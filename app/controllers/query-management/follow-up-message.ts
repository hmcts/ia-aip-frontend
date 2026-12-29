import { Router } from 'express';
import { paths } from '../../paths';
import { DocumentManagementService } from '../../service/document-management-service';
import UpdateAppealService from '../../service/update-appeal-service';
import {
  deleteEvidence,
  getMessageConfirmation,
  getMessageCya,
  getMessagePage,
  getMessagePermissionPage, getPathFromType,
  MessageType,
  postMessageCya,
  postMessagePage,
  postMessagePermissionPage,
  uploadEvidence
} from './common-message-functions';

function setupFollowUpMessageController(middleware: Middleware[], updateAppealService: UpdateAppealService, documentManagementService: DocumentManagementService): Router {
  const router = Router();
  const type: MessageType = 'followUp';
  router.get(paths.qmFollowUpMessage.permission, middleware, getMessagePermissionPage(type));
  router.post(paths.qmFollowUpMessage.permission, middleware, postMessagePermissionPage(type));
  router.get(paths.qmFollowUpMessage.message, middleware, getMessagePage(type));
  const messagePath = getPathFromType(type).message;
  router.post(paths.qmFollowUpMessage.upload, middleware, uploadEvidence(messagePath));
  router.get(paths.qmFollowUpMessage.delete, middleware, deleteEvidence(messagePath));
  router.post(paths.qmFollowUpMessage.message, middleware, postMessagePage(type));
  router.get(paths.qmFollowUpMessage.cya, middleware, getMessageCya(type));
  router.post(paths.qmFollowUpMessage.cya, middleware, postMessageCya(type, updateAppealService, documentManagementService));
  router.get(paths.qmFollowUpMessage.confirmation, middleware, getMessageConfirmation);
  return router;
}

export {
  setupFollowUpMessageController
};
