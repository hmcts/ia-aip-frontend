import { NextFunction, Request, Response, Router } from 'express';
import moment from 'moment/moment';
import i18n from '../../../locale/en.json';
import { paths } from '../../paths';
import { DocumentManagementService } from '../../service/document-management-service';
import UpdateAppealService from '../../service/update-appeal-service';
import { addDaysToDate } from '../../utils/date-utils';
import { addSummaryRow, Delimiter } from '../../utils/summary-list';
import { getFileUploadError } from '../../utils/upload-utils';
import { deleteTemporaryMessageFields, formatTextForCYA, toIsoDate } from '../../utils/utils';
import {
  messageListValidation,
  createStructuredError,
  futureDateValidation,
  messageSendValidation,
  statementValidation
} from '../../utils/validations/fields-validations';
import { deleteEvidence, postMessage, setMessageDetailsFromBody, uploadEvidence } from './common-message-functions';

function getMessageListPage(req: Request, res: Response, next: NextFunction) {
  try {
    deleteTemporaryMessageFields(req);
    return res.render('query-management/message-list.njk', {
      previousPage: paths.common.overview,
      commonQueries: i18n.pages.messageList.commonQueries
    });
  } catch (e) {
    next(e);
  }
}

function postMessageListPage(req: Request, res: Response, next: NextFunction) {
  try {
    const validation = messageListValidation(req.body);
    if (validation) {
      return res.render('query-management/message-list.njk', {
        previousPage: paths.common.overview,
        commonQueries: i18n.pages.messageList.commonQueries,
        errors: validation,
        errorList: Object.values(validation)
      });
    }
    const chosenCommonQueryValue = i18n.pages.messageList.commonQueries
      .some(query => query.value === req.body['queries']);
    if (chosenCommonQueryValue) {
      return res.redirect(`${paths.queryManagement.commonQueries}?queryValue=${req.body['queries']}`);
    } else {
      return res.redirect(paths.queryManagement.sendMessage.permission);
    }
  } catch (e) {
    next(e);
  }
}

function getCommonQueryPage(req: Request, res: Response, next: NextFunction) {
  try {
    const queryValue = req?.query?.['queryValue'];
    const queryObj = i18n.pages.messageList.commonQueries
      .find(query => query.value === queryValue);
    if (!queryObj) {
      return res.redirect(paths.queryManagement.messageList);
    }
    return res.render('query-management/common-query.njk', {
      previousPage: paths.queryManagement.messageList,
      query: queryObj
    });
  } catch (e) {
    next(e);
  }
}

function getSendMessagePermissionPage(req: Request, res: Response, next: NextFunction) {
  try {
    return res.render('query-management/send-message-permission.njk', {
      previousPage: paths.queryManagement.messageList,
      formAction: paths.queryManagement.sendMessage.permission
    });
  } catch (e) {
    next(e);
  }
}

function postSendMessagePermissionPage(req: Request, res: Response, next: NextFunction) {
  try {
    const validation = statementValidation(req.body, i18n.validationErrors.sendMessagePermissionStatement);
    if (validation) {
      return res.render('query-management/send-message-permission.njk', {
        previousPage: paths.queryManagement.messageList,
        formAction: paths.queryManagement.sendMessage.permission,
        error: validation,
        errorList: Object.values(validation)
      });
    }

    return res.redirect(paths.queryManagement.sendMessage.message);
  } catch (error) {
    next(error);
  }
}

function getSendMessagePage(req: Request, res: Response, next: NextFunction) {
  try {
    const errCode: string = req?.query['errorCode'] as string;
    const errors = { 'file-upload': createStructuredError('file-upload', getFileUploadError(errCode)) };
    return res.render('query-management/send-message.njk', {
      previousPage: paths.queryManagement.sendMessage.permission,
      title: i18n.pages.sendMessage.title,
      hasSubject: true,
      subject: req.session.appeal?.messageSubject,
      details: req.session.appeal?.messageDetails,
      evidenceUploadAction: paths.queryManagement.sendMessage.upload,
      evidences: req.session.appeal?.messageDocs || [],
      evidenceCTA: paths.queryManagement.sendMessage.delete,
      shouldAskAboutHearing: true,
      hearingDate: req.session.appeal?.hearingDate,
      isHearingRelated: req.session.appeal?.isHearingRelated,
      formAction: paths.queryManagement.sendMessage.message,
      errors: errCode ? errors : undefined,
      errorList: errCode ? Object.values(errors) : undefined
    });
  } catch (e) {
    next(e);
  }
}

function postSendMessagePage(req: Request, res: Response, next: NextFunction) {
  try {
    setMessageDetailsFromBody(req, true);
    let validation: ValidationErrors = messageSendValidation(req.body);
    if (req.body?.['isHearingRelated'] == 'Yes') {
      const dateValidation: ValidationErrors = futureDateValidation(req.body);
      if (validation || dateValidation) {
        validation = { ...validation, ...dateValidation };
      }
    }
    if (validation) {
      const hearingDateKeys = ['isHearingRelated', 'date', 'day', 'month', 'year'];
      let hearingErrorMessage: string;
      for (const key of hearingDateKeys) {
        if (validation[key]) {
          hearingErrorMessage = validation[key].text;
          break;
        }
      }
      return res.render('query-management/send-message.njk', {
        previousPage: paths.queryManagement.sendMessage.permission,
        title: i18n.pages.sendMessage.title,
        hasSubject: true,
        subject: req.body?.[i18n.pages.sendMessage.subjectId],
        details: req.body?.[i18n.pages.sendMessage.messageId],
        evidenceUploadAction: paths.queryManagement.sendMessage.upload,
        evidences: req.session.appeal?.messageDocs || [],
        evidenceCTA: paths.queryManagement.sendMessage.delete,
        shouldAskAboutHearing: true,
        isHearingRelated: req.session.appeal?.isHearingRelated,
        hearingDate: req.session.appeal?.hearingDate,
        hearingErrorMessage: hearingErrorMessage,
        formAction: paths.queryManagement.sendMessage.message,
        errors: validation,
        errorList: Object.values(validation)
      });
    }
    return res.redirect(paths.queryManagement.sendMessage.cya);
  } catch (e) {
    next(e);
  }
}

function getSendMessageCya(req: Request, res: Response, next: NextFunction) {
  try {
    if (!req.session.appeal?.messageDetails || !req.session.appeal?.messageSubject || !req.session.appeal?.isHearingRelated) {
      return res.redirect(paths.queryManagement.sendMessage.message);
    }
    const summaryRows: SummaryRow[] = buildSummaryRows(req);
    return res.render('templates/check-and-send.njk', {
      pageTitle: i18n.pages.checkYourAnswers.title,
      continuePath: paths.queryManagement.sendMessage.cya,
      previousPage: paths.queryManagement.sendMessage.message,
      cancelPath: paths.common.overview,
      noContactUs: true,
      summaryRows
    });
  } catch (e) {
    next(e);
  }
}

function buildSummaryRows(req: Request): SummaryRow[] {
  const summaryRows: SummaryRow[] = [
    addSummaryRow(
      i18n.pages.sendMessage.subjectLabel,
      [formatTextForCYA(req.session.appeal.messageSubject)],
      paths.queryManagement.sendMessage.message
    ),
    addSummaryRow(
      i18n.pages.sendMessage.messageLabel,
      [formatTextForCYA(req.session.appeal.messageDetails)],
      paths.queryManagement.sendMessage.message
    ),
    addSummaryRow(
      i18n.pages.sendMessage.isHearingRelated.label,
      [formatTextForCYA(req.session.appeal.isHearingRelated)],
      paths.queryManagement.sendMessage.message
    )
  ];

  if (req.session.appeal.isHearingRelated == 'Yes') {
    const hearingDate: AppealDate = req.session.appeal.hearingDate;
    summaryRows.push(addSummaryRow(
      i18n.pages.sendMessage.isHearingRelated.dateCya,
      [hearingDate.day, moment.months(Number.parseInt(hearingDate.month, 10) - 1), hearingDate.year],
      paths.queryManagement.sendMessage.message,
      Delimiter.SPACE));
  }

  if (req.session.appeal?.messageDocs?.length > 0) {
    const evidenceText = req.session.appeal.messageDocs.map((evidence) => evidence.originalname);
    summaryRows.push(addSummaryRow(i18n.pages.sendMessage.uploadDocsCya, evidenceText, paths.queryManagement.sendMessage.message, Delimiter.BREAK_LINE));
  }

  return summaryRows;
}

function postSendMessageCya(updateAppealService: UpdateAppealService, documentManagementService: DocumentManagementService, postMessageFn = postMessage) {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      const specificQmFieldsToAdd: QmQuery = {
        subject: req.session.appeal.messageSubject,
        isHearingRelated: req.session.appeal.isHearingRelated
      };
      if (req.session.appeal.isHearingRelated == 'Yes') {
        specificQmFieldsToAdd.hearingDate = toIsoDate(req.session.appeal.hearingDate);
      }

      await postMessageFn(req, specificQmFieldsToAdd, documentManagementService, updateAppealService);

      return res.redirect(paths.queryManagement.sendMessage.confirmation);
    } catch (e) {
      next(e);
    }
  };
}

function getSendMessageConfirmation(req: Request, res: Response, next: NextFunction) {
  try {
    return res.render('templates/confirmation-page.njk', {
      title: i18n.pages.sendMessage.confirmation.title,
      whatNextListItems: i18n.pages.sendMessage.confirmation.whatNextListItems,
      date: addDaysToDate(10)
    });
  } catch (e) {
    next(e);
  }
}

function setupMessageListController(middleware: Middleware[], updateAppealService: UpdateAppealService, documentManagementService: DocumentManagementService): Router {
  const router = Router();
  router.get(paths.queryManagement.messageList, middleware, getMessageListPage);
  router.post(paths.queryManagement.messageList, middleware, postMessageListPage);
  router.get(paths.queryManagement.commonQueries, middleware, getCommonQueryPage);
  router.get(paths.queryManagement.sendMessage.permission, middleware, getSendMessagePermissionPage);
  router.post(paths.queryManagement.sendMessage.permission, middleware, postSendMessagePermissionPage);
  router.get(paths.queryManagement.sendMessage.message, middleware, getSendMessagePage);
  router.post(paths.queryManagement.sendMessage.upload, middleware, uploadEvidence(paths.queryManagement.sendMessage.message));
  router.get(paths.queryManagement.sendMessage.delete, middleware, deleteEvidence(paths.queryManagement.sendMessage.message));
  router.post(paths.queryManagement.sendMessage.message, middleware, postSendMessagePage);
  router.get(paths.queryManagement.sendMessage.cya, middleware, getSendMessageCya);
  router.post(paths.queryManagement.sendMessage.cya, middleware, postSendMessageCya(updateAppealService, documentManagementService));
  router.get(paths.queryManagement.sendMessage.confirmation, middleware, getSendMessageConfirmation);
  return router;
}

export {
  getMessageListPage,
  postMessageListPage,
  getCommonQueryPage,
  getSendMessagePermissionPage,
  postSendMessagePermissionPage,
  getSendMessagePage,
  postSendMessagePage,
  getSendMessageCya,
  buildSummaryRows,
  postSendMessageCya,
  getSendMessageConfirmation,
  setupMessageListController
};
