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

function setupCloseMessageController(middleware: Middleware[], updateAppealService: UpdateAppealService, documentManagementService: DocumentManagementService): Router {
  const router = Router();
  const type: MessageType = 'close';
  router.get(paths.qmCloseMessage.permission, middleware, getMessagePermissionPage(type));
  router.post(paths.qmCloseMessage.permission, middleware, postMessagePermissionPage(type));
  router.get(paths.qmCloseMessage.message, middleware, getMessagePage(type));
  const messagePath = getPathFromType(type).message;
  router.post(paths.qmCloseMessage.upload, middleware, uploadEvidence(messagePath));
  router.get(paths.qmCloseMessage.delete, middleware, deleteEvidence(messagePath));
  router.post(paths.qmCloseMessage.message, middleware, postMessagePage(type));
  router.get(paths.qmCloseMessage.cya, middleware, getMessageCya(type));
  router.post(paths.qmCloseMessage.cya, middleware, postMessageCya(type, updateAppealService, documentManagementService));
  router.get(paths.qmCloseMessage.confirmation, middleware, getMessageConfirmation);
  return router;
}

export {
  setupCloseMessageController
};
