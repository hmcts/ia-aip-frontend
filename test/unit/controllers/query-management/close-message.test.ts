import { setupCloseMessageController } from '../../../../app/controllers/query-management/close-message';
import { paths } from '../../../../app/paths';
import { DocumentManagementService } from '../../../../app/service/document-management-service';
import UpdateAppealService from '../../../../app/service/update-appeal-service';
import { expect, sinon } from '../../../utils/testUtils';

const express = require('express');

describe('Close query controller', async () => {
  describe('setupCloseMessageController', async () => {
    it('should setup the routes', async () => {
      const sandbox = sinon.createSandbox();
      const routerPostStub: sinon.SinonStub = sandbox.stub(express.Router, 'post');
      const routerGetStub: sinon.SinonStub = sandbox.stub(express.Router, 'get');

      setupCloseMessageController([], undefined as UpdateAppealService, undefined as DocumentManagementService);
      expect(routerGetStub.calledWith(paths.queryManagement.closeMessage.permission)).to.equal(true);
      expect(routerPostStub.calledWith(paths.queryManagement.closeMessage.permission)).to.equal(true);
      expect(routerGetStub.calledWith(paths.queryManagement.closeMessage.message)).to.equal(true);
      expect(routerPostStub.calledWith(paths.queryManagement.closeMessage.upload)).to.equal(true);
      expect(routerGetStub.calledWith(paths.queryManagement.closeMessage.delete)).to.equal(true);
      expect(routerPostStub.calledWith(paths.queryManagement.closeMessage.message)).to.equal(true);
      expect(routerGetStub.calledWith(paths.queryManagement.closeMessage.cya)).to.equal(true);
      expect(routerPostStub.calledWith(paths.queryManagement.closeMessage.cya)).to.equal(true);
      expect(routerGetStub.calledWith(paths.queryManagement.closeMessage.confirmation)).to.equal(true);
      sandbox.restore();
    });
  });
});