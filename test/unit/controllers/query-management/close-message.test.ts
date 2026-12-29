import { Request, Response } from 'express';
import { Session } from 'express-session';
import {
  buildSummaryRows,
  getCloseMessageConfirmation,
  getCloseMessageCya,
  getCloseMessagePage,
  postCloseMessageCya,
  postCloseMessagePage,
  setupCloseMessageController
} from '../../../../app/controllers/query-management/close-message';
import { paths } from '../../../../app/paths';
import { DocumentManagementService } from '../../../../app/service/document-management-service';
import UpdateAppealService from '../../../../app/service/update-appeal-service';
import i18n from '../../../../locale/en.json';
import { buildExpectedError, buildExpectedRequiredError, expect, makeFileMock, sinon } from '../../../utils/testUtils';
const express = require('express');

describe('Close query controller', () => {
  let sandbox: sinon.SinonSandbox;
  let req: Partial<Request>;
  let res: Partial<Response>;
  let next: sinon.SinonStub;
  let renderStub: sinon.SinonStub;
  let redirectStub: sinon.SinonStub;
  let updateAppealService: Partial<UpdateAppealService>;
  let documentManagementService: Partial<DocumentManagementService>;
  const hearingDate: AppealDate = { day: '01', month: '01', year: '1999' };

  beforeEach(() => {
    sandbox = sinon.createSandbox();
    req = {
      session: {
        appeal: {} as Partial<Appeal>
      } as Partial<Session>,
      query: {},
      params: {
        id: '1234'
      },
      body: {},
      cookies: {
        '__auth-token': 'atoken'
      },
      idam: {
        userDetails: {
          uid: 'idamUID'
        } as Partial<IdamDetails>
      }
    } as Partial<Request>;

    redirectStub = sandbox.stub();
    renderStub = sandbox.stub();
    res = {
      redirect: redirectStub,
      render: renderStub,
      send: sandbox.stub()
    } as Partial<Response>;

    next = sandbox.stub();
  });

  afterEach(() => {
    sandbox.restore();
  });

  describe('getCloseMessagePage', () => {
    it('getCloseMessagePage renders with empty fields and no errors', () => {
      getCloseMessagePage(req as Request, res as Response, next);

      expectRenderedCalledOnceWithArgs(renderStub, 'query-management/send-message.njk',
        {
          previousPage: '/close-message-permission/1234',
          title: i18n.pages.closeMessage.title,
          customHint: i18n.pages.closeMessage.help,
          customLabel: i18n.pages.closeMessage.desc,
          hasSubject: false,
          details: undefined,
          evidenceUploadAction: '/close-message/upload/1234',
          evidences: [],
          evidenceCTA: '/close-message/delete/1234',
          shouldAskAboutHearing: false,
          formAction: '/close-message/1234',
          errors: undefined,
          errorList: undefined
        });
    });

    it('getCloseMessagePage renders with non-empty fields and errors', () => {
      req.query['errorCode'] = 'someErrorCode';
      req.session.appeal.messageSubject = 'someSubject';
      req.session.appeal.messageDetails = 'someDetails';
      const fileOne = makeFileMock('one');
      const fileTwo = makeFileMock('two');
      req.session.appeal.messageDocs = [fileOne, fileTwo];
      req.session.appeal.hearingDate = { day: '1', month: '2', year: '1999' };
      req.session.appeal.isHearingRelated = 'Yes';

      getCloseMessagePage(req as Request, res as Response, next);

      const error = buildExpectedError('file-upload', i18n.validationErrors.fileUpload.noFileSelected);
      expectRenderedCalledOnceWithArgs(renderStub, 'query-management/send-message.njk',
        {
          previousPage: '/close-message-permission/1234',
          title: i18n.pages.closeMessage.title,
          customHint: i18n.pages.closeMessage.help,
          customLabel: i18n.pages.closeMessage.desc,
          hasSubject: false,
          details: 'someDetails',
          evidenceUploadAction: '/close-message/upload/1234',
          evidences: [fileOne, fileTwo],
          evidenceCTA: '/close-message/delete/1234',
          shouldAskAboutHearing: false,
          formAction: '/close-message/1234',
          errors: { 'file-upload': error },
          errorList: [error]
        });
    });

    it('catches error if thrown', () => {
      const error = new Error('the error');
      renderStub.throws(error);

      getCloseMessagePage(req as Request, res as Response, next);

      expect(next.calledOnceWith(error)).to.equal(true);
    });
  });

  describe('postCloseMessagePage', () => {
    it('postCloseMessagePage renders with error if base validation fails with empty fields', () => {
      postCloseMessagePage(req as Request, res as Response, next);
      const detailsError = buildExpectedRequiredError('messageDetails');
      expectRenderedCalledOnceWithArgs(renderStub, 'query-management/send-message.njk',
        {
          previousPage: '/close-message-permission/1234',
          title: i18n.pages.closeMessage.title,
          customHint: i18n.pages.closeMessage.help,
          customLabel: i18n.pages.closeMessage.desc,
          hasSubject: false,
          details: undefined,
          evidenceUploadAction: '/close-message/upload/1234',
          evidences: [],
          evidenceCTA: '/close-message/delete/1234',
          shouldAskAboutHearing: false,
          formAction: '/close-message/1234',
          errors: { messageDetails: detailsError },
          errorList: [detailsError]
        });
    });

    it('postCloseMessagePage redirects to cya if all valid', () => {
      req.body[i18n.pages.sendMessage.subjectId] = 'someSubject';
      req.body[i18n.pages.sendMessage.messageId] = 'someDetails';
      req.session.appeal.messageDocs = [makeFileMock('')];

      postCloseMessagePage(req as Request, res as Response, next);

      expect(renderStub).to.not.be.called;
      expect(redirectStub).to.be.calledOnceWith('/close-message/confirm/1234');
    });

    it('catches error if thrown', () => {
      const error = new Error('the error');
      renderStub.throws(error);

      postCloseMessagePage(req as Request, res as Response, next);

      expect(next.calledOnceWith(error)).to.equal(true);
    });
  });

  describe('getCloseMessageCya', () => {
    it('getCloseMessageCya redirects back to sendMessage if missing messageDetails from req', () => {
      getCloseMessageCya(req as Request, res as Response, next);

      expect(redirectStub).to.be.calledOnceWith('/close-message/1234');
      expect(renderStub).not.to.be.called;
    });

    it('getCloseMessageCya renders cya with summary rows', () => {
      req.session.appeal.messageDetails = 'something';
      req.session.appeal.messageSubject = 'something';
      req.session.appeal.isHearingRelated = 'No';

      getCloseMessageCya(req as Request, res as Response, next);

      expect(redirectStub).not.to.be.called;
      expectRenderedCalledOnceWithArgs(renderStub, 'templates/check-and-send.njk', {
        pageTitle: i18n.pages.checkYourAnswers.title,
        continuePath: '/close-message/confirm/1234',
        previousPage: '/close-message/1234',
        cancelPath: '/view-message/1234',
        noContactUs: true,
        summaryRows: sinon.match.any
      });
    });

    it('catches error if thrown', () => {
      const error = new Error('the error');
      redirectStub.throws(error);

      getCloseMessageCya(req as Request, res as Response, next);

      expect(next.calledOnceWith(error)).to.equal(true);
    });
  });

  describe('buildSummaryRows', () => {
    it('builds correct summary rows with  hearing related and no docs', () => {
      req.session.appeal.messageSubject = 'subject';
      req.session.appeal.messageDetails = 'details';
      req.session.appeal.isHearingRelated = 'Yes';
      req.session.appeal.hearingDate = hearingDate;

      const actualRows = buildSummaryRows(req as Request, );

      expect(actualRows).to.deep.equal([{
        key: { text: 'Message details' },
        value: { html: 'details' },
        actions: {
          items: [{
            href: '/close-message/1234',
            text: 'Change',
            visuallyHiddenText: 'Message details'
          }]
        }
      }]);
    });

    it('builds correct summary rows with no hearing related and docs', () => {
      req.session.appeal.messageSubject = 'subject';
      req.session.appeal.messageDetails = 'details';
      req.session.appeal.isHearingRelated = 'No';
      req.session.appeal.hearingDate = hearingDate;
      req.session.appeal.messageDocs = [makeFileMock('one'), makeFileMock('two')];

      const actualRows = buildSummaryRows(req as Request);

      expect(actualRows).to.deep.equal([{
        key: { text: 'Message details' },
        value: { html: 'details' },
        actions: {
          items: [{
            href: '/close-message/1234',
            text: 'Change',
            visuallyHiddenText: 'Message details'
          }]
        }
      }, {
        key: { text: 'Supporting documents' },
        value: { html: 'fileone.pdf<br>filetwo.pdf' },
        actions: {
          items: [{
            href: '/close-message/1234',
            text: 'Change',
            visuallyHiddenText: 'Supporting documents'
          }]
        }
      }]);
    });
  });

  describe('postCloseMessageCya', () => {
    it('postMessage with redirects', async () => {
      const postQueryStub = sandbox.stub().resolves();
      await postCloseMessageCya(updateAppealService as UpdateAppealService, documentManagementService as DocumentManagementService, postQueryStub)(req as Request, res as Response, next);
      expect(postQueryStub).to.have.been.calledOnceWithExactly(
        req,
        {
          parentId: '1234'
        },
        documentManagementService,
        updateAppealService,
        i18n.pages.closeMessage.messageDetailsPrefix
      );

      expect(res.redirect).to.have.been.calledOnceWithExactly(
        '/close-message/confirmation/1234'
      );

      expect(next).not.to.have.been.called;
    });

    it('catches error if thrown', async () => {
      const error = new Error('the error');
      redirectStub.throws(error);

      await postCloseMessageCya(updateAppealService as UpdateAppealService, documentManagementService as DocumentManagementService, sinon.stub())(req as Request, res as Response, next);

      expect(next.calledOnceWith(error)).to.equal(true);
    });
  });

  describe('getCloseMessageConfirmation', () => {
    it('renders page correctly and deletes temporary query fields', () => {
      const clock: sinon.SinonFakeTimers = sandbox.useFakeTimers(new Date('2025-06-15'));
      getCloseMessageConfirmation(req as Request, res as Response, next);

      expectRenderedCalledOnceWithArgs(renderStub, 'templates/confirmation-page.njk', {
        title: i18n.pages.sendMessage.confirmation.title,
        whatNextListItems: i18n.pages.sendMessage.confirmation.whatNextListItems,
        date: '25 June 2025'
      });

      clock.restore();
    });

    it('catches error if thrown', () => {
      const error = new Error('the error');
      renderStub.throws(error);

      getCloseMessageConfirmation(req as Request, res as Response, next);

      expect(next.calledOnceWith(error)).to.equal(true);
    });
  });

  describe('setupCloseMessageController', () => {
    it('should setup the routes', () => {
      const routerPostStub: sinon.SinonStub = sandbox.stub(express.Router, 'post');
      const routerGetStub: sinon.SinonStub = sandbox.stub(express.Router, 'get');

      setupCloseMessageController([], updateAppealService as UpdateAppealService, documentManagementService as DocumentManagementService);
      expect(routerGetStub.calledWith(paths.queryManagement.closeMessage.message)).to.equal(true);
      expect(routerPostStub.calledWith(paths.queryManagement.closeMessage.upload)).to.equal(true);
      expect(routerGetStub.calledWith(paths.queryManagement.closeMessage.delete)).to.equal(true);
      expect(routerPostStub.calledWith(paths.queryManagement.closeMessage.message)).to.equal(true);
      expect(routerGetStub.calledWith(paths.queryManagement.closeMessage.cya)).to.equal(true);
      expect(routerPostStub.calledWith(paths.queryManagement.closeMessage.cya)).to.equal(true);
      expect(routerGetStub.calledWith(paths.queryManagement.closeMessage.confirmation)).to.equal(true);
    });
  });

});