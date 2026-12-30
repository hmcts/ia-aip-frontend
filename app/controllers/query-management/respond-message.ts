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

function setupRespondMessageController(middleware: Middleware[], updateAppealService: UpdateAppealService, documentManagementService: DocumentManagementService): Router {
  const router = Router();
  const type: MessageType = 'respond';
  router.get(paths.qmRespondMessage.permission, middleware, getMessagePermissionPage(type));
  router.post(paths.qmRespondMessage.permission, middleware, postMessagePermissionPage(type));
  router.get(paths.qmRespondMessage.message, middleware, getMessagePage(type));
  const messagePath = getPathFromType(type).message;
  router.post(paths.qmRespondMessage.upload, middleware, uploadEvidence(messagePath));
  router.get(paths.qmRespondMessage.delete, middleware, deleteEvidence(messagePath));
  router.post(paths.qmRespondMessage.message, middleware, postMessagePage(type));
  router.get(paths.qmRespondMessage.cya, middleware, getMessageCya(type));
  router.post(paths.qmRespondMessage.cya, middleware, postMessageCya(type, updateAppealService, documentManagementService));
  router.get(paths.qmRespondMessage.confirmation, middleware, getMessageConfirmation);
  return router;
}

export {
  setupRespondMessageController
};
