import { setupFollowUpMessageController } from '../../../../app/controllers/query-management/follow-up-message';
import { paths } from '../../../../app/paths';
import { DocumentManagementService } from '../../../../app/service/document-management-service';
import UpdateAppealService from '../../../../app/service/update-appeal-service';
import { expect, sinon } from '../../../utils/testUtils';

const express = require('express');

describe('Follow up query controller', async () => {
  describe('setupFollowUpMessageController', async () => {
    it('should setup the routes', async () => {
      const sandbox = sinon.createSandbox();
      const routerPostStub: sinon.SinonStub = sandbox.stub(express.Router, 'post');
      const routerGetStub: sinon.SinonStub = sandbox.stub(express.Router, 'get');

      setupFollowUpMessageController([], undefined as UpdateAppealService, undefined as DocumentManagementService);
      expect(routerGetStub.calledWith(paths.queryManagement.followUpMessage.permission)).to.equal(true);
      expect(routerPostStub.calledWith(paths.queryManagement.followUpMessage.permission)).to.equal(true);
      expect(routerGetStub.calledWith(paths.queryManagement.followUpMessage.message)).to.equal(true);
      expect(routerPostStub.calledWith(paths.queryManagement.followUpMessage.upload)).to.equal(true);
      expect(routerGetStub.calledWith(paths.queryManagement.followUpMessage.delete)).to.equal(true);
      expect(routerPostStub.calledWith(paths.queryManagement.followUpMessage.message)).to.equal(true);
      expect(routerGetStub.calledWith(paths.queryManagement.followUpMessage.cya)).to.equal(true);
      expect(routerPostStub.calledWith(paths.queryManagement.followUpMessage.cya)).to.equal(true);
      expect(routerGetStub.calledWith(paths.queryManagement.followUpMessage.confirmation)).to.equal(true);
      sandbox.restore();
    });
  });
});