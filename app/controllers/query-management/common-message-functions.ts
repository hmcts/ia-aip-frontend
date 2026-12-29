import { randomUUID } from 'node:crypto';
import { NextFunction, Request, Response } from 'express';
import i18n from '../../../locale/en.json';
import { Events } from '../../data/events';
import { paths } from '../../paths';
import { DocumentManagementService } from '../../service/document-management-service';
import UpdateAppealService from '../../service/update-appeal-service';
import { addSummaryRow, Delimiter } from '../../utils/summary-list';
import { getFileUploadError } from '../../utils/upload-utils';
import { deleteTemporaryMessageFields, formatTextForCYA } from '../../utils/utils';
import {
  createStructuredError,
  followUpMessageValidation,
  statementValidation
} from '../../utils/validations/fields-validations';

function setMessageDetailsFromBody(req: Request, isInitialMessage: boolean) {
  req.session.appeal.messageDetails = req.body?.[i18n.pages.sendMessage.messageId];
  if (isInitialMessage) {
    req.session.appeal.messageSubject = req.body?.[i18n.pages.sendMessage.subjectId];
    req.session.appeal.isHearingRelated = req.body?.['isHearingRelated'];
    req.session.appeal.hearingDate = { day: req.body?.['day'], month: req.body?.['month'], year: req.body?.['year'] };
  }
}

function getMessagePath(path: string, id: string) {
  return id ? path.replace(':id', id) : path;
}

function uploadEvidence(path: string) {
  return (req: Request, res: Response, next: NextFunction): void => {
    try {
      const isInitialMessage: boolean = !(req.params && Object.keys(req.params).includes('id'));
      setMessageDetailsFromBody(req, isInitialMessage);

      const messagePath = getMessagePath(path, req?.params ? req.params['id'] : undefined);
      if (req.file) {
        const messageDocs: MulterFile[] = req.session.appeal.messageDocs ? [...req.session.appeal.messageDocs] : [];
        const id = messageDocs.length + 1;
        messageDocs.push({ ...req.file, id });
        req.session.appeal.messageDocs = messageDocs;
        return res.redirect(messagePath);
      } else if (res?.locals?.errorCode) {
        return res.redirect(`${messagePath}?errorCode=${res.locals.errorCode}`);
      } else {
        return res.redirect(`${messagePath}?errorCode=noFileSelected`);
      }
    } catch (e) {
      next(e);
    }
  };
}

function deleteEvidence(path: string) {
  return (req: Request, res: Response, next: NextFunction): void => {
    try {
      const messagePath = getMessagePath(path, req?.params ? req.params['id'] : undefined);
      if (req.query.id) {
        const messageDocs: MulterFile[] = req.session.appeal.messageDocs ? [...req.session.appeal.messageDocs] : [];
        req.session.appeal.messageDocs = messageDocs.filter(file => file.id != req.query.id)
          .map((doc, index) => {
            return { ...doc, id: (index + 1) };
          });
        return res.redirect(messagePath);
      } else {
        return res.redirect(`${messagePath}?errorCode=noFileExists`);
      }
    } catch (e) {
      next(e);
    }
  };
}

function getNameFromId(query: QmQuery, idamId: string) {
  if (query.isHmctsStaff != 'Yes') {
    return query?.createdBy === idamId ? 'You' : 'Previous representative';
  } else {
    return 'The Tribunal';
  }
}

type MessageType = 'close' | 'followUp' | 'respond';

function getPathFromType(type: MessageType) {
  switch (type) {
    case 'close':
      return paths.qmCloseMessage;
    case 'followUp':
      return paths.qmFollowUpMessage;
    case 'respond':
      return paths.qmRespondMessage;
    default:
      throw new Error(`Message Type ${type} not supported.`);
  }
}

function getMessagePermissionPage(type: MessageType) {
  const messagePath = getPathFromType(type);
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      const parentId = req.params['id'];
      return res.render('query-management/send-message-permission.njk', {
        previousPage: getMessagePath(paths.queryManagement.viewMessage, parentId),
        formAction: getMessagePath(messagePath.permission, parentId),
      });
    } catch (e) {
      next(e);
    }
  };
}

function postMessagePermissionPage(type: MessageType) {
  const messagePath = getPathFromType(type);
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      const parentId = req.params['id'];
      const validation = statementValidation(req.body, i18n.validationErrors.sendMessagePermissionStatement);
      if (validation) {
        return res.render('query-management/send-message-permission.njk', {
          previousPage: getMessagePath(paths.queryManagement.viewMessage, parentId),
          formAction: getMessagePath(messagePath.permission, parentId),
          error: validation,
          errorList: Object.values(validation)
        });
      }

      return res.redirect(getMessagePath(messagePath.message, parentId));
    } catch (error) {
      next(error);
    }
  };
}

function getMessagePageContentFromType(type: MessageType) {
  switch (type) {
    case 'close':
      return i18n.pages.closeMessage;
    case 'followUp':
      return i18n.pages.followUpMessage;
    case 'respond':
      return i18n.pages.respondMessage;
    default:
      throw new Error(`Message Type ${type} not supported.`);
  }
}

function getMessagePage(type: MessageType) {
  const messagePath = getPathFromType(type);
  const content = getMessagePageContentFromType(type);
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      const parentId = req.params['id'];
      const errCode: string = req?.query['errorCode'] as string;
      const errors = { 'file-upload': createStructuredError('file-upload', getFileUploadError(errCode)) };
      const renderObj = {
        previousPage: getMessagePath(messagePath.permission, parentId),
        title: content.title,
        hasSubject: false,
        details: req.session.appeal?.messageDetails,
        evidenceUploadAction: getMessagePath(messagePath.upload, parentId),
        evidences: req.session.appeal?.messageDocs || [],
        evidenceCTA: getMessagePath(messagePath.delete, parentId),
        shouldAskAboutHearing: false,
        formAction: getMessagePath(messagePath.message, parentId),
        errors: errCode ? errors : undefined,
        errorList: errCode ? Object.values(errors) : undefined
      };
      if (type === 'close') {
        renderObj['customHint'] = i18n.pages.closeMessage.help;
        renderObj['customLabel'] = i18n.pages.closeMessage.desc;
      }
      return res.render('query-management/send-message.njk', renderObj);
    } catch (e) {
      next(e);
    }
  };
}

function postMessagePage(type: MessageType) {
  const messagePath = getPathFromType(type);
  const content = getMessagePageContentFromType(type);
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      setMessageDetailsFromBody(req, false);
      const parentId = req.params['id'];
      const validation: ValidationErrors = followUpMessageValidation(req.body);
      if (validation) {
        const renderObj = {
          previousPage: getMessagePath(messagePath.permission, parentId),
          title: content.title,
          hasSubject: false,
          details: req.body?.[i18n.pages.sendMessage.messageId],
          evidenceUploadAction: getMessagePath(messagePath.upload, parentId),
          evidences: req.session.appeal?.messageDocs || [],
          evidenceCTA: getMessagePath(messagePath.delete, parentId),
          shouldAskAboutHearing: false,
          formAction: getMessagePath(messagePath.message, parentId),
          errors: validation,
          errorList: Object.values(validation)
        };
        if (type === 'close') {
          renderObj['customHint'] = i18n.pages.closeMessage.help;
          renderObj['customLabel'] = i18n.pages.closeMessage.desc;
        }
        return res.render('query-management/send-message.njk', renderObj);
      }
      return res.redirect(getMessagePath(messagePath.cya, parentId));
    } catch (e) {
      next(e);
    }
  };
}

function getMessageCya(type: MessageType) {
  const messagePath = getPathFromType(type);
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      const parentId = req.params['id'];
      if (!req.session.appeal?.messageDetails) {
        return res.redirect(getMessagePath(messagePath.message, parentId));
      }
      const summaryRows: SummaryRow[] = buildSummaryRows(req, messagePath.message);
      return res.render('templates/check-and-send.njk', {
        pageTitle: i18n.pages.checkYourAnswers.title,
        continuePath: getMessagePath(messagePath.cya, parentId),
        previousPage: getMessagePath(messagePath.message, parentId),
        cancelPath: getMessagePath(paths.queryManagement.viewMessage, parentId),
        noContactUs: true,
        summaryRows
      });
    } catch (e) {
      next(e);
    }
  };
}

function buildSummaryRows(req: Request, message: string): SummaryRow[] {
  const parentId = req.params['id'];
  const messagePath = getMessagePath(message, parentId);
  const summaryRows: SummaryRow[] = [
    addSummaryRow(
      i18n.pages.sendMessage.messageLabel,
      [formatTextForCYA(req.session.appeal.messageDetails)],
      messagePath
    ),
  ];

  if (req.session.appeal?.messageDocs && req.session.appeal?.messageDocs.length > 0) {
    const evidenceText = req.session.appeal.messageDocs.map((evidence) => evidence.originalname);
    summaryRows.push(addSummaryRow(i18n.pages.sendMessage.uploadDocsCya, evidenceText, messagePath, Delimiter.BREAK_LINE));
  }

  return summaryRows;
}

async function postMessage(req: Request, specificQmFieldsToAdd: QmQuery, documentManagementService: DocumentManagementService, updateAppealService: UpdateAppealService, extraBody = '') {
  const body: string = extraBody + req.session.appeal.messageDetails;
  const givenName = req.session.appeal?.application?.personalDetails?.givenNames || '';
  const familyName = req.session.appeal?.application?.personalDetails?.familyName || '';
  const qmQuery: QmQuery = {
    id: randomUUID(),
    body: body,
    name: `${givenName} ${familyName}`,
    createdBy: req.idam.userDetails.uid,
    createdOn: new Date().toISOString(),
    ...specificQmFieldsToAdd
  };
  if (req.session.appeal?.messageDocs) {
    qmQuery.attachments = await documentManagementService.uploadFiles(req, req.session.appeal.messageDocs);
  }
  const appeal: Appeal = {
    ...req.session.appeal
  };
  if (req.session.appeal?.qmLegalRepresentativeQueries?.caseMessages?.length > 0) {
    appeal.qmLegalRepresentativeQueries.caseMessages.push(qmQuery);
  } else {
    appeal.qmLegalRepresentativeQueries = {
      roleOnCase: '',
      caseMessages: [qmQuery]
    };
  }

  const appealUpdated: Appeal = await updateAppealService.submitEventRefactored(Events.RAISE_QUERY, appeal, req.idam.userDetails.uid, req.cookies['__auth-token']);
  req.session.refreshCasesList = true;

  req.session.appeal = {
    ...req.session.appeal,
    ...appealUpdated
  };
  deleteTemporaryMessageFields(req);
}

function postMessageCya(type: MessageType, updateAppealService: UpdateAppealService, documentManagementService: DocumentManagementService, postMessageFn = postMessage) {
  const messagePath = getPathFromType(type);
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      const parentId = req.params['id'];
      const specificQmFieldsToAdd: QmQuery = {
        parentId: parentId
      };
      const extraBody: string = type === 'close' ? i18n.pages.closeMessage.messageDetailsPrefix : '';

      await postMessageFn(req, specificQmFieldsToAdd, documentManagementService, updateAppealService, extraBody);

      return res.redirect(getMessagePath(messagePath.confirmation, parentId));
    } catch (e) {
      next(e);
    }
  };
}

function getMessageConfirmation(req: Request, res: Response, next: NextFunction) {
  try {
    return res.render('templates/confirmation-page.njk', {
      title: i18n.pages.sendMessage.confirmation.title,
      whatNextListItems: i18n.pages.sendMessage.confirmation.whatNextListItems
    });
  } catch (e) {
    next(e);
  }
}

export {
  MessageType,
  setMessageDetailsFromBody,
  getMessagePath,
  uploadEvidence,
  deleteEvidence,
  getNameFromId,
  getPathFromType,
  getMessagePermissionPage,
  postMessagePermissionPage,
  getMessagePageContentFromType,
  getMessagePage,
  postMessagePage,
  postMessage,
  getMessageCya,
  buildSummaryRows,
  postMessageCya,
  getMessageConfirmation,
};