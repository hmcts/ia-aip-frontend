import { NextFunction, Request, Response, Router } from 'express';
import i18n from '../../../locale/en.json';
import { paths } from '../../paths';
import { DocumentManagementService } from '../../service/document-management-service';
import UpdateAppealService from '../../service/update-appeal-service';
import { addDaysToDate } from '../../utils/date-utils';
import { addSummaryRow, Delimiter } from '../../utils/summary-list';
import { getFileUploadError } from '../../utils/upload-utils';
import { formatTextForCYA } from '../../utils/utils';
import {
  createStructuredError,
  followUpMessageValidation,
  statementValidation
} from '../../utils/validations/fields-validations';
import {
  deleteEvidence,
  getMessagePath,
  postMessage,
  setMessageDetailsFromBody,
  uploadEvidence
} from './common-message-functions';

function getFollowUpPermissionPage(req: Request, res: Response, next: NextFunction) {
  try {
    const parentId = req.params['id'];
    return res.render('query-management/send-message-permission.njk', {
      previousPage: getMessagePath(paths.queryManagement.viewMessage, parentId),
      formAction: getMessagePath(paths.queryManagement.followUpMessage.permission, parentId),
    });
  } catch (e) {
    next(e);
  }
}

function postFollowUpPermissionPage(req: Request, res: Response, next: NextFunction) {
  try {
    const parentId = req.params['id'];
    const validation = statementValidation(req.body, i18n.validationErrors.sendMessagePermissionStatement);
    if (validation) {
      return res.render('query-management/send-message-permission.njk', {
        previousPage: getMessagePath(paths.queryManagement.viewMessage, parentId),
        formAction: getMessagePath(paths.queryManagement.followUpMessage.permission, parentId),
        error: validation,
        errorList: Object.values(validation)
      });
    }

    return res.redirect(getMessagePath(paths.queryManagement.followUpMessage.message, parentId));
  } catch (error) {
    next(error);
  }
}

function getFollowUpPage(req: Request, res: Response, next: NextFunction) {
  try {
    const parentId = req.params['id'];
    const errCode: string = req?.query['errorCode'] as string;
    const errors = { 'file-upload': createStructuredError('file-upload', getFileUploadError(errCode)) };
    return res.render('query-management/send-message.njk', {
      previousPage: getMessagePath(paths.queryManagement.followUpMessage.permission, parentId),
      title: i18n.pages.followUpMessage.title,
      hasSubject: false,
      details: req.session.appeal?.messageDetails,
      evidenceUploadAction: getMessagePath(paths.queryManagement.followUpMessage.upload, parentId),
      evidences: req.session.appeal?.messageDocs || [],
      evidenceCTA: getMessagePath(paths.queryManagement.followUpMessage.delete, parentId),
      shouldAskAboutHearing: false,
      formAction: getMessagePath(paths.queryManagement.followUpMessage.message, parentId),
      errors: errCode ? errors : undefined,
      errorList: errCode ? Object.values(errors) : undefined
    });
  } catch (e) {
    next(e);
  }
}

function postFollowUpPage(req: Request, res: Response, next: NextFunction) {
  try {
    setMessageDetailsFromBody(req, false);
    const parentId = req.params['id'];
    const validation: ValidationErrors = followUpMessageValidation(req.body);
    if (validation) {
      return res.render('query-management/send-message.njk', {
        previousPage: getMessagePath(paths.queryManagement.followUpMessage.permission, parentId),
        title: i18n.pages.followUpMessage.title,
        hasSubject: false,
        details: req.body?.[i18n.pages.sendMessage.messageId],
        evidenceUploadAction: getMessagePath(paths.queryManagement.followUpMessage.upload, parentId),
        evidences: req.session.appeal?.messageDocs || [],
        evidenceCTA: getMessagePath(paths.queryManagement.followUpMessage.delete, parentId),
        shouldAskAboutHearing: false,
        formAction: getMessagePath(paths.queryManagement.followUpMessage.message, parentId),
        errors: validation,
        errorList: Object.values(validation)
      });
    }
    return res.redirect(getMessagePath(paths.queryManagement.followUpMessage.cya, parentId));
  } catch (e) {
    next(e);
  }
}

function getFollowUpCya(req: Request, res: Response, next: NextFunction) {
  try {
    const parentId = req.params['id'];
    if (!req.session.appeal?.messageDetails) {
      return res.redirect(getMessagePath(paths.queryManagement.followUpMessage.message, parentId));
    }
    const summaryRows: SummaryRow[] = buildSummaryRows(req);
    return res.render('templates/check-and-send.njk', {
      pageTitle: i18n.pages.checkYourAnswers.title,
      continuePath: getMessagePath(paths.queryManagement.followUpMessage.cya, parentId),
      previousPage: getMessagePath(paths.queryManagement.followUpMessage.message, parentId),
      cancelPath: getMessagePath(paths.queryManagement.viewMessage, parentId),
      noContactUs: true,
      summaryRows
    });
  } catch (e) {
    next(e);
  }
}

function buildSummaryRows(req: Request): SummaryRow[] {
  const parentId = req.params['id'];
  const followUpMessagePath = getMessagePath(paths.queryManagement.followUpMessage.message, parentId);
  const summaryRows: SummaryRow[] = [
    addSummaryRow(
      i18n.pages.sendMessage.messageLabel,
      [formatTextForCYA(req.session.appeal.messageDetails)],
      followUpMessagePath
    ),
  ];

  if (req.session.appeal?.messageDocs && req.session.appeal?.messageDocs.length > 0) {
    const evidenceText = req.session.appeal.messageDocs.map((evidence) => evidence.originalname);
    summaryRows.push(addSummaryRow(i18n.pages.sendMessage.uploadDocsCya, evidenceText, followUpMessagePath, Delimiter.BREAK_LINE));
  }

  return summaryRows;
}

function postFollowUpCya(updateAppealService: UpdateAppealService, documentManagementService: DocumentManagementService, postMessageFn = postMessage) {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      const parentId = req.params['id'];
      const specificQmFieldsToAdd: QmQuery = {
        parentId: parentId
      };

      await postMessageFn(req, specificQmFieldsToAdd, documentManagementService, updateAppealService);

      return res.redirect(getMessagePath(paths.queryManagement.followUpMessage.confirmation, parentId));
    } catch (e) {
      next(e);
    }
  };
}

function getFollowUpConfirmation(req: Request, res: Response, next: NextFunction) {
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

function setupFollowUpMessageController(middleware: Middleware[], updateAppealService: UpdateAppealService, documentManagementService: DocumentManagementService): Router {
  const router = Router();
  router.get(paths.queryManagement.followUpMessage.permission, middleware, getFollowUpPermissionPage);
  router.post(paths.queryManagement.followUpMessage.permission, middleware, postFollowUpPermissionPage);
  router.get(paths.queryManagement.followUpMessage.message, middleware, getFollowUpPage);
  router.post(paths.queryManagement.followUpMessage.upload, middleware, uploadEvidence(paths.queryManagement.followUpMessage.message));
  router.get(paths.queryManagement.followUpMessage.delete, middleware, deleteEvidence(paths.queryManagement.followUpMessage.message));
  router.post(paths.queryManagement.followUpMessage.message, middleware, postFollowUpPage);
  router.get(paths.queryManagement.followUpMessage.cya, middleware, getFollowUpCya);
  router.post(paths.queryManagement.followUpMessage.cya, middleware, postFollowUpCya(updateAppealService, documentManagementService));
  router.get(paths.queryManagement.followUpMessage.confirmation, middleware, getFollowUpConfirmation);
  return router;
}

export {
  getFollowUpPermissionPage,
  postFollowUpPermissionPage,
  getFollowUpPage,
  postFollowUpPage,
  getFollowUpCya,
  buildSummaryRows,
  postFollowUpCya,
  getFollowUpConfirmation,
  setupFollowUpMessageController
};
