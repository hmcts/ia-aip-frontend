import { Request, Response } from 'express';
import { Session } from 'express-session';
import {
  deleteEvidence,
  getNameFromId,
  getMessagePath,
  setMessageDetailsFromBody,
  uploadEvidence, getMessagePage, postMessagePage, getMessageCya, buildSummaryRows, postMessageCya,
  getMessageConfirmation, getMessagePermissionPage, postMessagePermissionPage, getPathFromType, MessageType,
  getMessagePageContentFromType
} from '../../../../app/controllers/query-management/common-message-functions';
import { Events } from '../../../../app/data/events';
import { paths } from '../../../../app/paths';
import { DocumentManagementService } from '../../../../app/service/document-management-service';
import UpdateAppealService from '../../../../app/service/update-appeal-service';
import i18n from '../../../../locale/en.json';
import { buildExpectedError, buildExpectedRequiredError, expect, makeFileMock, sinon } from '../../../utils/testUtils';

const proxyquire = require('proxyquire').noCallThru();

describe('Common query functions', () => {
  let sandbox: sinon.SinonSandbox;
  let req: Partial<Request>;
  let res: Partial<Response>;
  let next: sinon.SinonStub;
  let renderStub: sinon.SinonStub;
  let redirectStub: sinon.SinonStub;
  let submitStub: sinon.SinonStub;
  let uploadStub: sinon.SinonStub;
  let updateAppealService: Partial<UpdateAppealService>;
  let documentManagementService: Partial<DocumentManagementService>;
  const hearingDate: AppealDate = { day: '01', month: '01', year: '1999' };
  let clock: sinon.SinonFakeTimers;
  const mockDate: Date = new Date('2025-06-16');

  beforeEach(() => {
    sandbox = sinon.createSandbox();
    clock = sandbox.useFakeTimers(mockDate);
    req = {
      session: {
        appeal: {} as Partial<Appeal>
      } as Partial<Session>,
      query: {},
      body: {},
      params: {
        id: '1234'
      },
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

    submitStub = sandbox.stub();
    uploadStub = sandbox.stub().resolves();
    updateAppealService = {
      submitEventRefactored: submitStub
    };
    documentManagementService = {
      uploadFiles: uploadStub
    };

    next = sandbox.stub();
  });

  afterEach(() => {
    clock.restore();
    sandbox.restore();
  });

  describe('setMessageDetailsFromBody', () => {
    it('always sets details if present in body', () => {
      req.body[i18n.pages.sendMessage.subjectId] = 'someSubject';
      req.body[i18n.pages.sendMessage.messageId] = 'someDetails';
      req.body['isHearingRelated'] = 'Yes';
      req.body['day'] = '10';
      req.body['month'] = '10';
      req.body['year'] = '2026';
      setMessageDetailsFromBody(req as Request, false);

      expect(req.session.appeal.messageDetails).to.equal('someDetails');
      expect(req.session.appeal.messageSubject).to.be.undefined;
      expect(req.session.appeal.isHearingRelated).to.be.undefined;
      expect(req.session.appeal.hearingDate).to.be.undefined;
    });

    it('sets other fields if true', () => {
      req.body[i18n.pages.sendMessage.subjectId] = 'someSubject';
      req.body[i18n.pages.sendMessage.messageId] = 'someDetails';
      req.body['isHearingRelated'] = 'Yes';
      req.body['day'] = '10';
      req.body['month'] = '10';
      req.body['year'] = '2026';

      setMessageDetailsFromBody(req as Request, true);

      expect(req.session.appeal.messageSubject).to.equal('someSubject');
      expect(req.session.appeal.messageDetails).to.equal('someDetails');
      expect(req.session.appeal.isHearingRelated).to.equal('Yes');
      expect(req.session.appeal.hearingDate).to.deep.equal({ day: '10', month: '10', year: '2026' });
    });

    it('sets hearing fields undefined if missing', () => {
      setMessageDetailsFromBody(req as Request, true);

      expect(req.session.appeal.messageSubject).to.be.undefined;
      expect(req.session.appeal.messageDetails).to.be.undefined;
      expect(req.session.appeal.isHearingRelated).to.be.undefined;
      expect(req.session.appeal.hearingDate).to.deep.equal({ day: undefined, month: undefined, year: undefined });
    });
  });

  describe('getMessagePath', () => {
    it('replaces :id with id', () => {
      expect(getMessagePath('test/:id', 'someId')).to.equal('test/someId');
      expect(getMessagePath('test/:somethingElseid', 'someId')).to.equal('test/:somethingElseid');
    });

    it('returns base path if no id given', () => {
      expect(getMessagePath('test/:id', undefined)).to.equal('test/:id');
      expect(getMessagePath('anything', undefined)).to.equal('anything');
    });
  });

  describe('uploadEvidence', () => {
    it('redirects to noFileSelected if no file found', () => {
      uploadEvidence('/send-message')(req as Request, res as Response, next);

      expect(redirectStub).to.be.calledOnceWith('/send-message?errorCode=noFileSelected');
    });

    it('redirects to multerErrorCode if res.locals.errorCode', () => {
      res.locals = { errorCode: 'someRandomErrorCode' };

      uploadEvidence('/send-message')(req as Request, res as Response, next);

      expect(redirectStub).to.be.calledOnceWith('/send-message?errorCode=someRandomErrorCode');
    });

    it('redirects to correct path if file appended successfully with existing messageDocs', () => {
      const fileOne: MulterFile = makeFileMock('One');
      const fileTwo: MulterFile = makeFileMock('Two');
      req.session.appeal.messageDocs = [fileOne];
      req.file = fileTwo;
      uploadEvidence('/send-message')(req as Request, res as Response, next);

      fileTwo.id = 2;
      expect(redirectStub).to.be.calledOnceWith('/send-message');
      expect(req.session.appeal.messageDocs).to.deep.equal([fileOne, fileTwo]);
    });

    it('redirects to correct path if file appended successfully with no messageDocs', () => {
      const fileOne: MulterFile = makeFileMock('One');
      req.file = fileOne;
      uploadEvidence('/send-message')(req as Request, res as Response, next);

      fileOne.id = 1;
      expect(redirectStub).to.be.calledOnceWith('/send-message');
      expect(req.session.appeal.messageDocs).to.deep.equal([fileOne]);
    });

    it('redirects to noFileSelected if no file found for followUp message', () => {
      req.params = { 'id': 'someId' };
      uploadEvidence('/follow-up-message/:id')(req as Request, res as Response, next);

      expect(redirectStub).to.be.calledOnceWith('/follow-up-message/someId?errorCode=noFileSelected');
    });

    it('redirects to multerErrorCode if res.locals.errorCode for followUp message', () => {
      req.params = { 'id': 'someId' };
      res.locals = { errorCode: 'someRandomErrorCode' };

      uploadEvidence('/follow-up-message/:id')(req as Request, res as Response, next);

      expect(redirectStub).to.be.calledOnceWith('/follow-up-message/someId?errorCode=someRandomErrorCode');
    });

    it('redirects to correct path if file appended successfully with existing messageDocs for followUp message', () => {
      req.params = { 'id': 'someId' };
      const fileOne: MulterFile = makeFileMock('One');
      const fileTwo: MulterFile = makeFileMock('Two');
      req.session.appeal.messageDocs = [fileOne];
      req.file = fileTwo;
      uploadEvidence('/follow-up-message/:id')(req as Request, res as Response, next);

      fileTwo.id = 2;
      expect(redirectStub).to.be.calledOnceWith('/follow-up-message/someId');
      expect(req.session.appeal.messageDocs).to.deep.equal([fileOne, fileTwo]);
    });

    it('redirects to correct path if file appended successfully with no messageDocs for followUp message', () => {
      req.params = { 'id': 'someId' };
      const fileOne: MulterFile = makeFileMock('One');
      req.file = fileOne;
      uploadEvidence('/follow-up-message/:id')(req as Request, res as Response, next);

      fileOne.id = 1;
      expect(redirectStub).to.be.calledOnceWith('/follow-up-message/someId');
      expect(req.session.appeal.messageDocs).to.deep.equal([fileOne]);
    });

    it('catches error if thrown', () => {
      const error = new Error('the error');
      redirectStub.throws(error);

      uploadEvidence('/follow-up-message/:id')(req as Request, res as Response, next);

      expect(next.calledOnceWith(error)).to.equal(true);
    });
  });

  describe('deleteEvidence', () => {
    it('redirects to noFileExists if no query id', () => {
      deleteEvidence('/send-message')(req as Request, res as Response, next);

      expect(redirectStub).to.be.calledOnceWith('/send-message?errorCode=noFileExists');
    });

    it('filters out given id and redirects if found id in messageDocs', () => {
      const fileOne: MulterFile = makeFileMock('One');
      const fileTwo: MulterFile = makeFileMock('Two');

      req.query = { 'id': fileOne.id };
      req.session.appeal.messageDocs = [fileOne, fileTwo];

      expect(req.session.appeal.messageDocs).to.deep.equal([fileOne, fileTwo]);
      deleteEvidence('/send-message')(req as Request, res as Response, next);

      expect(req.session.appeal.messageDocs).to.not.deep.contain(fileOne);
      expect(req.session.appeal.messageDocs).to.not.deep.contain(fileTwo);

      fileTwo.id = 1;
      expect(req.session.appeal.messageDocs).to.deep.contain(fileTwo);
      expect(req.session.appeal.messageDocs).to.deep.equal([fileTwo]);

      expect(redirectStub).to.be.calledOnceWith('/send-message');
    });

    it('does not filter out given id but still redirects if no found id in messageDocs', () => {
      const fileOne: MulterFile = makeFileMock('One');
      const fileTwo: MulterFile = makeFileMock('Two');

      req.query = { 'id': 'randomId' };
      req.session.appeal.messageDocs = [fileOne, fileTwo];

      expect(req.session.appeal.messageDocs).to.deep.equal([fileOne, fileTwo]);
      deleteEvidence('/send-message')(req as Request, res as Response, next);

      expect(req.session.appeal.messageDocs).to.not.deep.equal([fileOne, fileTwo]);

      fileOne.id = 1;
      fileTwo.id = 2;
      expect(req.session.appeal.messageDocs).to.deep.contain(fileTwo);
      expect(req.session.appeal.messageDocs).to.deep.equal([fileOne, fileTwo]);

      expect(redirectStub).to.be.calledOnceWith('/send-message');
    });

    it('redirects to noFileExists if no query id for followUp', () => {
      req.params = { id: 'someId' };
      deleteEvidence('/follow-up-message/:id')(req as Request, res as Response, next);

      expect(redirectStub).to.be.calledOnceWith('/follow-up-message/someId?errorCode=noFileExists');
    });

    it('filters out given id and redirects if found id in messageDocs for followUp', () => {
      const fileOne: MulterFile = makeFileMock('One');
      const fileTwo: MulterFile = makeFileMock('Two');

      req.params = { id: 'someId' };
      req.query = { 'id': fileOne.id };
      req.session.appeal.messageDocs = [fileOne, fileTwo];

      expect(req.session.appeal.messageDocs).to.deep.equal([fileOne, fileTwo]);
      deleteEvidence('/follow-up-message/:id')(req as Request, res as Response, next);

      expect(req.session.appeal.messageDocs).to.not.deep.contain(fileOne);
      expect(req.session.appeal.messageDocs).to.not.deep.contain(fileTwo);

      fileTwo.id = 1;
      expect(req.session.appeal.messageDocs).to.deep.contain(fileTwo);
      expect(req.session.appeal.messageDocs).to.deep.equal([fileTwo]);

      expect(redirectStub).to.be.calledOnceWith('/follow-up-message/someId');
    });

    it('does not filter out given id but still redirects if no found id in messageDocs for followUp', () => {
      const fileOne: MulterFile = makeFileMock('One');
      const fileTwo: MulterFile = makeFileMock('Two');

      req.params = { id: 'someId' };
      req.query = { 'id': 'randomId' };
      req.session.appeal.messageDocs = [fileOne, fileTwo];

      expect(req.session.appeal.messageDocs).to.deep.equal([fileOne, fileTwo]);
      deleteEvidence('/follow-up-message/:id')(req as Request, res as Response, next);

      expect(req.session.appeal.messageDocs).to.not.deep.equal([fileOne, fileTwo]);

      fileOne.id = 1;
      fileTwo.id = 2;
      expect(req.session.appeal.messageDocs).to.deep.contain(fileTwo);
      expect(req.session.appeal.messageDocs).to.deep.equal([fileOne, fileTwo]);

      expect(redirectStub).to.be.calledOnceWith('/follow-up-message/someId');
    });

    it('catches error if thrown', () => {
      const error = new Error('the error');
      redirectStub.throws(error);

      deleteEvidence('/send-message')(req as Request, res as Response, next);

      expect(next.calledOnceWith(error)).to.equal(true);
    });
  });

  describe('getNameFromId', () => {
    const query = { createdBy: undefined, isHmctsStaff: undefined };
    it('returns Previous representative if no query createdBy', () => {
      expect(getNameFromId(query, 'idamId')).to.equal('Previous representative');
    });

    it('returns The Tribunal if isHmctsStaff not No', () => {
      query.createdBy = 'otherId';
      query.isHmctsStaff = 'Yes';
      expect(getNameFromId(query, 'idamId')).to.equal('The Tribunal');
    });

    it('returns You if isHmctsStaff Yes and idam id does match query created by', () => {
      query.createdBy = 'idamId';
      query.isHmctsStaff = 'No';
      expect(getNameFromId(query, 'idamId')).to.equal('You');
    });

    it('returns Previous representative if isHmctsStaff Yes and idam id does not match query created by', () => {
      query.createdBy = 'idamId';
      query.isHmctsStaff = 'No';
      expect(getNameFromId(query, 'otherIdamId')).to.equal('Previous representative');
    });
  });

  describe('getMessagePermissionPage', () => {
    it('renders page correctly', async () => {
      await getMessagePermissionPage('close')(req as Request, res as Response, next);

      expectRenderedCalledOnceWithArgs(renderStub, 'query-management/send-message-permission.njk', {
        formAction: '/close-message-permission/1234',
        previousPage: '/view-message/1234'
      });
    });

    it('catches error if thrown', async () => {
      const error = new Error('the error');
      renderStub.throws(error);

      await getMessagePermissionPage('close')(req as Request, res as Response, next);

      expect(next.calledOnceWith(error)).to.equal(true);
    });
  });

  describe('postMessagePermissionPage', () => {
    it('renders page with error if validation fails', async () => {
      await postMessagePermissionPage('close')(req as Request, res as Response, next);

      const error = buildExpectedError('statement', i18n.validationErrors.sendMessagePermissionStatement);
      expectRenderedCalledOnceWithArgs(renderStub, 'query-management/send-message-permission.njk', {
        formAction: '/close-message-permission/1234',
        previousPage: '/view-message/1234',
        error: { statement: error },
        errorList: [error]
      });

      expect(redirectStub).to.not.be.called;
    });

    it('redirects to sendMessage if validation passes', async () => {
      req.body['statement'] = 'Yes';

      await postMessagePermissionPage('close')(req as Request, res as Response, next);

      expect(redirectStub).to.be.calledOnceWith('/close-message/1234');
      expect(renderStub).to.not.be.called;
    });

    it('catches error if thrown', async () => {
      const error = new Error('the error');
      renderStub.throws(error);

      await postMessagePermissionPage('close')(req as Request, res as Response, next);

      expect(next.calledOnceWith(error)).to.equal(true);
    });
  });

  describe('getMessagePage', async () => {
    describe('close message', async () => {
      it('getMessagePage renders with empty fields and no errors', async () => {
        await getMessagePage('close')(req as Request, res as Response, next);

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

      it('getMessagePage renders with non-empty fields and errors', async () => {
        req.query['errorCode'] = 'someErrorCode';
        req.session.appeal.messageSubject = 'someSubject';
        req.session.appeal.messageDetails = 'someDetails';
        const fileOne = makeFileMock('one');
        const fileTwo = makeFileMock('two');
        req.session.appeal.messageDocs = [fileOne, fileTwo];
        req.session.appeal.hearingDate = { day: '1', month: '2', year: '1999' };
        req.session.appeal.isHearingRelated = 'Yes';

        await getMessagePage('close')(req as Request, res as Response, next);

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

      it('catches error if thrown', async () => {
        const error = new Error('the error');
        renderStub.throws(error);

        await getMessagePage('close')(req as Request, res as Response, next);

        expect(next.calledOnceWith(error)).to.equal(true);
      });
    });

    describe('followUp message', async () => {
      it('getMessagePage renders with empty fields and no errors', async () => {
        await getMessagePage('followUp')(req as Request, res as Response, next);

        expectRenderedCalledOnceWithArgs(renderStub, 'query-management/send-message.njk',
          {
            previousPage: '/follow-up-message-permission/1234',
            title: i18n.pages.followUpMessage.title,
            hasSubject: false,
            details: undefined,
            evidenceUploadAction: '/follow-up-message/upload/1234',
            evidences: [],
            evidenceCTA: '/follow-up-message/delete/1234',
            shouldAskAboutHearing: false,
            formAction: '/follow-up-message/1234',
            errors: undefined,
            errorList: undefined
          });
      });

      it('getMessagePage renders with non-empty fields and errors', async () => {
        req.query['errorCode'] = 'someErrorCode';
        req.session.appeal.messageSubject = 'someSubject';
        req.session.appeal.messageDetails = 'someDetails';
        const fileOne = makeFileMock('one');
        const fileTwo = makeFileMock('two');
        req.session.appeal.messageDocs = [fileOne, fileTwo];
        req.session.appeal.hearingDate = { day: '1', month: '2', year: '1999' };
        req.session.appeal.isHearingRelated = 'Yes';

        await getMessagePage('followUp')(req as Request, res as Response, next);

        const error = buildExpectedError('file-upload', i18n.validationErrors.fileUpload.noFileSelected);
        expectRenderedCalledOnceWithArgs(renderStub, 'query-management/send-message.njk',
          {
            previousPage: '/follow-up-message-permission/1234',
            title: i18n.pages.followUpMessage.title,
            hasSubject: false,
            details: 'someDetails',
            evidenceUploadAction: '/follow-up-message/upload/1234',
            evidences: [fileOne, fileTwo],
            evidenceCTA: '/follow-up-message/delete/1234',
            shouldAskAboutHearing: false,
            formAction: '/follow-up-message/1234',
            errors: { 'file-upload': error },
            errorList: [error]
          });
      });

      it('catches error if thrown', async () => {
        const error = new Error('the error');
        renderStub.throws(error);

        await getMessagePage('followUp')(req as Request, res as Response, next);

        expect(next.calledOnceWith(error)).to.equal(true);
      });
    });

    describe('respond message', async () => {
      it('getMessagePage renders with empty fields and no errors', async () => {
        await getMessagePage('respond')(req as Request, res as Response, next);

        expectRenderedCalledOnceWithArgs(renderStub, 'query-management/send-message.njk',
          {
            previousPage: '/respond-message-permission/1234',
            title: i18n.pages.respondMessage.title,
            customHint: i18n.pages.respondMessage.help,
            customLabel: i18n.pages.respondMessage.desc,
            hasSubject: false,
            details: undefined,
            evidenceUploadAction: '/respond-message/upload/1234',
            evidences: [],
            evidenceCTA: '/respond-message/delete/1234',
            shouldAskAboutHearing: false,
            formAction: '/respond-message/1234',
            errors: undefined,
            errorList: undefined
          });
      });

      it('getMessagePage renders with non-empty fields and errors', async () => {
        req.query['errorCode'] = 'someErrorCode';
        req.session.appeal.messageSubject = 'someSubject';
        req.session.appeal.messageDetails = 'someDetails';
        const fileOne = makeFileMock('one');
        const fileTwo = makeFileMock('two');
        req.session.appeal.messageDocs = [fileOne, fileTwo];
        req.session.appeal.hearingDate = { day: '1', month: '2', year: '1999' };
        req.session.appeal.isHearingRelated = 'Yes';

        await getMessagePage('respond')(req as Request, res as Response, next);

        const error = buildExpectedError('file-upload', i18n.validationErrors.fileUpload.noFileSelected);
        expectRenderedCalledOnceWithArgs(renderStub, 'query-management/send-message.njk',
          {
            previousPage: '/respond-message-permission/1234',
            title: i18n.pages.respondMessage.title,
            hasSubject: false,
            customHint: i18n.pages.respondMessage.help,
            customLabel: i18n.pages.respondMessage.desc,
            details: 'someDetails',
            evidenceUploadAction: '/respond-message/upload/1234',
            evidences: [fileOne, fileTwo],
            evidenceCTA: '/respond-message/delete/1234',
            shouldAskAboutHearing: false,
            formAction: '/respond-message/1234',
            errors: { 'file-upload': error },
            errorList: [error]
          });
      });

      it('catches error if thrown', async () => {
        const error = new Error('the error');
        renderStub.throws(error);

        await getMessagePage('respond')(req as Request, res as Response, next);

        expect(next.calledOnceWith(error)).to.equal(true);
      });
    });
  });

  describe('postMessagePage', async () => {
    describe('close message', async () => {
      it('postMessagePage renders with error if base validation fails with empty fields', async () => {
        await postMessagePage('close')(req as Request, res as Response, next);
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

      it('postMessagePage redirects to cya if all valid', async () => {
        req.body[i18n.pages.sendMessage.subjectId] = 'someSubject';
        req.body[i18n.pages.sendMessage.messageId] = 'someDetails';
        req.session.appeal.messageDocs = [makeFileMock('')];

        await postMessagePage('close')(req as Request, res as Response, next);

        expect(renderStub).to.not.be.called;
        expect(redirectStub).to.be.calledOnceWith('/close-message/confirm/1234');
      });

      it('catches error if thrown', async () => {
        const error = new Error('the error');
        renderStub.throws(error);

        await postMessagePage('close')(req as Request, res as Response, next);

        expect(next.calledOnceWith(error)).to.equal(true);
      });
    });

    describe('followUp message', async () => {
      it('postMessagePage renders with error if base validation fails with empty fields', async () => {
        await postMessagePage('followUp')(req as Request, res as Response, next);
        const detailsError = buildExpectedRequiredError('messageDetails');
        expectRenderedCalledOnceWithArgs(renderStub, 'query-management/send-message.njk',
          {
            previousPage: '/follow-up-message-permission/1234',
            title: i18n.pages.followUpMessage.title,
            hasSubject: false,
            details: undefined,
            evidenceUploadAction: '/follow-up-message/upload/1234',
            evidences: [],
            evidenceCTA: '/follow-up-message/delete/1234',
            shouldAskAboutHearing: false,
            formAction: '/follow-up-message/1234',
            errors: { messageDetails: detailsError },
            errorList: [detailsError]
          });
      });

      it('postMessagePage redirects to cya if all valid', async () => {
        req.body[i18n.pages.sendMessage.subjectId] = 'someSubject';
        req.body[i18n.pages.sendMessage.messageId] = 'someDetails';
        req.session.appeal.messageDocs = [makeFileMock('')];

        await postMessagePage('followUp')(req as Request, res as Response, next);

        expect(renderStub).to.not.be.called;
        expect(redirectStub).to.be.calledOnceWith('/follow-up-message/confirm/1234');
      });

      it('catches error if thrown', async () => {
        const error = new Error('the error');
        renderStub.throws(error);

        await postMessagePage('followUp')(req as Request, res as Response, next);

        expect(next.calledOnceWith(error)).to.equal(true);
      });
    });

    describe('respond message', async () => {
      it('postMessagePage renders with error if base validation fails with empty fields', async () => {
        await postMessagePage('respond')(req as Request, res as Response, next);
        const detailsError = buildExpectedRequiredError('messageDetails');
        expectRenderedCalledOnceWithArgs(renderStub, 'query-management/send-message.njk',
          {
            previousPage: '/respond-message-permission/1234',
            title: i18n.pages.respondMessage.title,
            hasSubject: false,
            details: undefined,
            customHint: i18n.pages.respondMessage.help,
            customLabel: i18n.pages.respondMessage.desc,
            evidenceUploadAction: '/respond-message/upload/1234',
            evidences: [],
            evidenceCTA: '/respond-message/delete/1234',
            shouldAskAboutHearing: false,
            formAction: '/respond-message/1234',
            errors: { messageDetails: detailsError },
            errorList: [detailsError]
          });
      });

      it('postMessagePage redirects to cya if all valid', async () => {
        req.body[i18n.pages.sendMessage.subjectId] = 'someSubject';
        req.body[i18n.pages.sendMessage.messageId] = 'someDetails';
        req.session.appeal.messageDocs = [makeFileMock('')];

        await postMessagePage('respond')(req as Request, res as Response, next);

        expect(renderStub).to.not.be.called;
        expect(redirectStub).to.be.calledOnceWith('/respond-message/confirm/1234');
      });

      it('catches error if thrown', async () => {
        const error = new Error('the error');
        renderStub.throws(error);

        await postMessagePage('respond')(req as Request, res as Response, next);

        expect(next.calledOnceWith(error)).to.equal(true);
      });
    });
  });

  describe('getMessageCya', async () => {
    it('getMessageCya redirects back to sendMessage if missing messageDetails from req', async () => {
      await getMessageCya('close')(req as Request, res as Response, next);

      expect(redirectStub).to.be.calledOnceWith('/close-message/1234');
      expect(renderStub).not.to.be.called;
    });

    it('getMessageCya renders cya with summary rows', async () => {
      req.session.appeal.messageDetails = 'something';
      req.session.appeal.messageSubject = 'something';
      req.session.appeal.isHearingRelated = 'No';

      await getMessageCya('close')(req as Request, res as Response, next);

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

    it('catches error if thrown', async () => {
      const error = new Error('the error');
      redirectStub.throws(error);

      await getMessageCya('close')(req as Request, res as Response, next);

      expect(next.calledOnceWith(error)).to.equal(true);
    });
  });

  describe('buildSummaryRows', async () => {
    it('builds correct summary rows with  hearing related and no docs', async () => {
      req.session.appeal.messageSubject = 'subject';
      req.session.appeal.messageDetails = 'details';
      req.session.appeal.isHearingRelated = 'Yes';
      req.session.appeal.hearingDate = hearingDate;

      const actualRows = buildSummaryRows(req as Request, '/someMessagePath/:id');

      expect(actualRows).to.deep.equal([{
        key: { text: 'Message details' },
        value: { html: 'details' },
        actions: {
          items: [{
            href: '/someMessagePath/1234',
            text: 'Change',
            visuallyHiddenText: 'Message details'
          }]
        }
      }]);
    });

    it('builds correct summary rows with no hearing related and docs', async () => {
      req.session.appeal.messageSubject = 'subject';
      req.session.appeal.messageDetails = 'details';
      req.session.appeal.isHearingRelated = 'No';
      req.session.appeal.hearingDate = hearingDate;
      req.session.appeal.messageDocs = [makeFileMock('one'), makeFileMock('two')];

      const actualRows = buildSummaryRows(req as Request, '/someMessagePath/:id');

      expect(actualRows).to.deep.equal([{
        key: { text: 'Message details' },
        value: { html: 'details' },
        actions: {
          items: [{
            href: '/someMessagePath/1234',
            text: 'Change',
            visuallyHiddenText: 'Message details'
          }]
        }
      }, {
        key: { text: 'Supporting documents' },
        value: { html: 'fileone.pdf<br>filetwo.pdf' },
        actions: {
          items: [{
            href: '/someMessagePath/1234',
            text: 'Change',
            visuallyHiddenText: 'Supporting documents'
          }]
        }
      }]);
    });
  });

  describe('postMessageCya', async () => {
    it('postMessageCya with no messageDocs and no queries redirects close message', async () => {
      req.session.appeal.messageSubject = 'someSubject';
      req.session.appeal.messageDetails = 'someDetails';
      req.session.appeal.application = {
        personalDetails: {
          givenNames: 'firstName',
          familyName: 'surname',
          dob: {} as AppealDate
        }
      } as AppealApplication;
      const testFile = {
        fileId: 'aFileId',
        name: 'fileName',
        dateUploaded: 'dateUploaded',
        description: 'description'
      };
      uploadStub.resolves([testFile]);

      req.session.appeal.qmLegalRepresentativeQueries = {
        roleOnCase: '',
        caseMessages: [
          {
            'attachments': [testFile],
            'body': 'someFirstDetails',
            'createdBy': 'idamUID',
            'createdOn': '2025-06-16T00:00:00.000Z',
            'id': '1234',
            'name': 'first second'
          } as QmQuery
        ]
      };
      const expectedAppeal = req.session.appeal;

      const postMessageCyaProxy = proxyquire('../../../../app/controllers/query-management/common-message-functions', { 'node:crypto': { randomUUID: () => '1234123412341234' } }).postMessageCya;
      await postMessageCyaProxy('close', updateAppealService as UpdateAppealService, documentManagementService as DocumentManagementService)(req as Request, res as Response, next);

      expectedAppeal.qmLegalRepresentativeQueries = {
        roleOnCase: '',
        caseMessages: [
          {
            'attachments': [testFile],
            'body': 'someFirstDetails',
            'createdBy': 'idamUID',
            'createdOn': '2025-06-16T00:00:00.000Z',
            'id': '1234',
            'name': 'first second'
          } as QmQuery,
          {
            'body': i18n.pages.closeMessage.messageDetailsPrefix + 'someDetails',
            'createdBy': 'idamUID',
            'createdOn': '2025-06-16T00:00:00.000Z',
            'id': '1234123412341234',
            'name': 'firstName surname',
            'parentId': '1234'
          } as QmQuery
        ]
      };

      expect(submitStub).to.have.been.calledOnceWithExactly(Events.RAISE_QUERY, expectedAppeal, 'idamUID', 'atoken');

      expect(res.redirect).to.have.been.calledOnceWithExactly(
        '/close-message/confirmation/1234'
      );
      expect(req.session.appeal.messageSubject).to.be.undefined;
      expect(req.session.appeal.messageDetails).to.be.undefined;
      expect(req.session.appeal.messageDocs).to.be.undefined;
      expect(next).not.to.have.been.called;
    });

    it('postMessageCya with messageDocs and existing queries redirects follow up message', async () => {
      req.session.appeal.messageSubject = 'someSubject';
      req.session.appeal.messageDetails = 'someDetails';
      req.session.appeal.application = {
        personalDetails: {
          givenNames: 'firstName',
          familyName: 'surname',
          dob: {} as AppealDate
        }
      } as AppealApplication;
      req.session.appeal.messageDocs = [makeFileMock('')];
      const testFile = {
        fileId: 'aFileId',
        name: 'fileName',
        dateUploaded: 'dateUploaded',
        description: 'description'
      };
      uploadStub.resolves([testFile]);
      const expectedAppeal = req.session.appeal;
      expect(expectedAppeal.qmLegalRepresentativeQueries).to.be.undefined;

      const postMessageCyaProxy = proxyquire('../../../../app/controllers/query-management/common-message-functions', { 'node:crypto': { randomUUID: () => '1234123412341234' } }).postMessageCya;
      await postMessageCyaProxy('followUp', updateAppealService as UpdateAppealService, documentManagementService as DocumentManagementService)(req as Request, res as Response, next);

      expectedAppeal.qmLegalRepresentativeQueries = {
        roleOnCase: '',
        caseMessages: [
          {
            'attachments': [testFile],
            'body': 'someDetails',
            'createdBy': 'idamUID',
            'createdOn': '2025-06-16T00:00:00.000Z',
            'id': '1234123412341234',
            'name': 'firstName surname',
            'parentId': '1234'
          } as QmQuery
        ]
      };

      expect(submitStub).to.have.been.calledOnceWithExactly(Events.RAISE_QUERY, expectedAppeal, 'idamUID', 'atoken');

      expect(res.redirect).to.have.been.calledOnceWithExactly(
        '/follow-up-message/confirmation/1234'
      );
      expect(req.session.appeal.messageSubject).to.be.undefined;
      expect(req.session.appeal.messageDetails).to.be.undefined;
      expect(req.session.appeal.messageDocs).to.be.undefined;
      expect(next).not.to.have.been.called;
    });

    it('postMessageCya with no messageDocs and no queries redirects respond message', async () => {
      req.session.appeal.messageSubject = 'someSubject';
      req.session.appeal.messageDetails = 'someDetails';
      req.session.appeal.application = {
        personalDetails: {
          givenNames: 'firstName',
          familyName: 'surname',
          dob: {} as AppealDate
        }
      } as AppealApplication;
      const testFile = {
        fileId: 'aFileId',
        name: 'fileName',
        dateUploaded: 'dateUploaded',
        description: 'description'
      };
      uploadStub.resolves([testFile]);

      req.session.appeal.qmLegalRepresentativeQueries = {
        roleOnCase: '',
        caseMessages: [
          {
            'attachments': [testFile],
            'body': 'someFirstDetails',
            'createdBy': 'idamUID',
            'createdOn': '2025-06-16T00:00:00.000Z',
            'id': '1234',
            'name': 'first second'
          } as QmQuery
        ]
      };
      const expectedAppeal = req.session.appeal;

      const postMessageCyaProxy = proxyquire('../../../../app/controllers/query-management/common-message-functions', { 'node:crypto': { randomUUID: () => '1234123412341234' } }).postMessageCya;
      await postMessageCyaProxy('respond', updateAppealService as UpdateAppealService, documentManagementService as DocumentManagementService)(req as Request, res as Response, next);

      expectedAppeal.qmLegalRepresentativeQueries = {
        roleOnCase: '',
        caseMessages: [
          {
            'attachments': [testFile],
            'body': 'someFirstDetails',
            'createdBy': 'idamUID',
            'createdOn': '2025-06-16T00:00:00.000Z',
            'id': '1234',
            'name': 'first second'
          } as QmQuery,
          {
            'body': 'someDetails',
            'createdBy': 'idamUID',
            'createdOn': '2025-06-16T00:00:00.000Z',
            'id': '1234123412341234',
            'name': 'firstName surname',
            'parentId': '1234'
          } as QmQuery
        ]
      };

      expect(submitStub).to.have.been.calledOnceWithExactly(Events.RAISE_QUERY, expectedAppeal, 'idamUID', 'atoken');

      expect(res.redirect).to.have.been.calledOnceWithExactly(
        '/respond-message/confirmation/1234'
      );
      expect(req.session.appeal.messageSubject).to.be.undefined;
      expect(req.session.appeal.messageDetails).to.be.undefined;
      expect(req.session.appeal.messageDocs).to.be.undefined;
      expect(next).not.to.have.been.called;
    });

    it('catches error if thrown', async () => {
      req.session.appeal.messageSubject = 'someSubject';
      req.session.appeal.messageDetails = 'someDetails';
      req.session.appeal.messageDocs = [];
      const error = new Error('the error');
      uploadStub.throws(error);

      await postMessageCya('close', updateAppealService as UpdateAppealService, documentManagementService as DocumentManagementService)(req as Request, res as Response, next);
      expect(req.session.appeal.messageSubject).to.not.be.undefined;
      expect(req.session.appeal.messageDetails).to.not.be.undefined;
      expect(req.session.appeal.messageDocs).to.not.be.undefined;
      expect(next.calledOnceWith(error)).to.equal(true);
    });
  });

  describe('getMessageConfirmation', async () => {
    it('renders page correctly and deletes temporary query fields', async () => {
      getMessageConfirmation(req as Request, res as Response, next);

      expectRenderedCalledOnceWithArgs(renderStub, 'templates/confirmation-page.njk', {
        title: i18n.pages.sendMessage.confirmation.title,
        whatNextListItems: i18n.pages.sendMessage.confirmation.whatNextListItems
      });
    });

    it('catches error if thrown', async () => {
      const error = new Error('the error');
      renderStub.throws(error);

      getMessageConfirmation(req as Request, res as Response, next);

      expect(next.calledOnceWith(error)).to.equal(true);
    });
  });

  describe('getPathFromType', () => {
    it('close returns correct path', () => {
      expect(getPathFromType('close')).to.equal(paths.qmCloseMessage);
    });

    it('followUp returns correct path', () => {
      expect(getPathFromType('followUp')).to.equal(paths.qmFollowUpMessage);
    });

    it('respond returns correct path', () => {
      expect(getPathFromType('respond')).to.equal(paths.qmRespondMessage);
    });

    it('invalid throws', () => {
      expect(() => getPathFromType('someInvalidType' as MessageType)).to
        .throw(Error, 'Message Type someInvalidType not supported.');
    });

    describe('getMessagePageContentFromType', () => {
      it('close returns correct path', () => {
        expect(getMessagePageContentFromType('close')).to.equal(i18n.pages.closeMessage);
      });

      it('followUp returns correct path', () => {
        expect(getMessagePageContentFromType('followUp')).to.equal(i18n.pages.followUpMessage);
      });

      it('respond returns correct path', () => {
        expect(getMessagePageContentFromType('respond')).to.equal(i18n.pages.respondMessage);
      });

      it('invalid throws', () => {
        expect(() => getMessagePageContentFromType('someInvalidType' as MessageType)).to
          .throw(Error, 'Message Type someInvalidType not supported.');
      });
    });
  });
});
