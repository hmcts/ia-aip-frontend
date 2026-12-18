import { Request, Response } from 'express';
import { Session } from 'express-session';
import {
  convertQueriesToTableValues,
  formatQueryForView,
  getChildMessage,
  getChildrenMessages,
  getParentMessage,
  getStatus,
  getViewMessagesPage,
  getViewMessagePage,
  setupViewMessageController, MessageStatus
} from '../../../../app/controllers/query-management/view-message';
import { paths } from '../../../../app/paths';
import i18n from '../../../../locale/en.json';
import { createQueryMock, expect, makeFileMock, sinon } from '../../../utils/testUtils';

const express = require('express');

describe('View messages controller', () => {
  let sandbox: sinon.SinonSandbox;
  let req: Partial<Request>;
  let res: Partial<Response>;
  let next: sinon.SinonStub;
  let renderStub: sinon.SinonStub;
  let redirectStub: sinon.SinonStub;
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
          uid: 'citizenIdamUid'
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

  describe('getParentMessage', () => {
    it('getParentMessage returns correctly', () => {
      const queryOne = { id: 'childId', parentId: 'parentId' };
      const queryTwo = { id: 'parentId' };
      const queryThree = { id: 'childTwoId', parentId: 'missingParentId' };
      const queries = [queryOne, queryTwo, queryThree];
      const returnQueryOne = getParentMessage(queries, queryOne);
      const returnQueryTwo = getParentMessage(queries, queryTwo);
      const returnQueryThree = getParentMessage(queries, queryThree);
      expect(returnQueryOne).to.deep.equal(queryTwo);
      expect(returnQueryTwo).to.deep.equal(queryTwo);
      expect(returnQueryThree).to.deep.equal(queryThree);
    });
  });

  describe('getChildrenMessages', () => {
    it('getChildrenMessages filters and sorts old to new correctly', () => {
      const dateTimeNow = new Date(2021, 1, 1, 5, 10, 30);
      const dateTimePast = new Date(2021, 1, 1, 5, 5, 30);
      const dateTimeFuture = new Date(2021, 1, 1, 5, 20, 30);
      const queryOne = { id: 'childId', parentId: 'parentId', createdOn: dateTimeNow.toISOString() };
      const queryTwo = { id: 'parentId', createdOn: dateTimeNow.toISOString() };
      const queryThree = { id: 'childTwoId', parentId: 'parentId', createdOn: dateTimeFuture.toISOString() };
      let queries = [queryOne, queryTwo, queryThree];
      const returnQueryOne = getChildrenMessages(queries, queryOne);
      let returnQueryTwo = getChildrenMessages(queries, queryTwo);
      const returnQueryThree = getChildrenMessages(queries, queryThree);
      expect(returnQueryOne).to.deep.equal([]);
      expect(returnQueryTwo).to.deep.equal([queryOne, queryThree]);
      expect(returnQueryThree).to.deep.equal([]);

      queryThree.createdOn = dateTimePast.toISOString();
      queries = [queryOne, queryTwo, queryThree];
      returnQueryTwo = getChildrenMessages(queries, queryTwo);
      expect(returnQueryTwo).to.deep.equal([queryThree, queryOne]);
    });
  });

  describe('getChildMessage', () => {
    it('getChildMessage filters and sorts old to new correctly and returns newest object', () => {
      const dateTimeNow = new Date(2021, 1, 1, 5, 10, 30);
      const dateTimePast = new Date(2021, 1, 1, 5, 5, 30);
      const dateTimeFuture = new Date(2021, 1, 1, 5, 20, 30);
      const queryOne = { id: 'childId', parentId: 'parentId', createdOn: dateTimeNow.toISOString() };
      const queryTwo = { id: 'parentId', createdOn: dateTimeNow.toISOString() };
      const queryThree = { id: 'childTwoId', parentId: 'parentId', createdOn: dateTimeFuture.toISOString() };
      let queries = [queryOne, queryTwo, queryThree];
      const returnQueryOne = getChildMessage(queries, queryOne);
      let returnQueryTwo = getChildMessage(queries, queryTwo);
      const returnQueryThree = getChildMessage(queries, queryThree);
      expect(returnQueryOne).to.deep.equal(queryOne);
      expect(returnQueryTwo).to.deep.equal(queryThree);
      expect(returnQueryThree).to.deep.equal(queryThree);

      queryThree.createdOn = dateTimePast.toISOString();
      queries = [queryOne, queryTwo, queryThree];
      returnQueryTwo = getChildMessage(queries, queryTwo);
      expect(returnQueryTwo).to.deep.equal(queryOne);
    });
  });

  describe('getStatus', () => {
    it('should return correct values if not closed', () => {
      const query = { id: 'childOne', parentId: 'parent', createdOn: '2026-01-04' };
      const queryTwo = { id: 'childTwo', parentId: 'parent', createdOn: '2026-01-03' };
      const queryThree = { id: 'parentTwo', createdOn: '2026-01-02' };
      const queryFour = { id: 'parent', createdOn: '2026-01-01' };
      let queries = [query, queryTwo, queryFour, queryThree];
      expect(getStatus(queries, queryFour as Partial<QmQuery>)).to.equal(MessageStatus.AWAITING_RESPONSE);
      query['body'] = i18n.pages.closeMessage.messageDetailsPrefix + 'some text';
      expect(getStatus(queries, queryFour as Partial<QmQuery>)).to.equal(MessageStatus.CLOSURE_REQUEST);
      queries = [query, queryFour, queryThree];
      expect(getStatus(queries, queryFour as Partial<QmQuery>)).to.equal(MessageStatus.TRIBUNAL_RESPONDED);
    });

    it('should return correct values if closed', () => {
      const query = { id: 'childOne', parentId: 'parent', createdOn: '2026-01-04', isClosed: 'Yes' };
      const queryTwo = { id: 'childTwo', parentId: 'parent', createdOn: '2026-01-03' };
      const queryThree = { id: 'parentTwo', createdOn: '2026-01-02' };
      const queryFour = { id: 'parent', createdOn: '2026-01-01' };
      let queries = [query, queryTwo, queryFour, queryThree];
      expect(getStatus(queries, queryFour as Partial<QmQuery>)).to.equal(MessageStatus.CLOSED);
      query['body'] = i18n.pages.closeMessage.messageDetailsPrefix + 'some text';
      expect(getStatus(queries, queryFour as Partial<QmQuery>)).to.equal(MessageStatus.CLOSED);
      queries = [query, queryFour, queryThree];
      expect(getStatus(queries, queryFour as Partial<QmQuery>)).to.equal(MessageStatus.CLOSED);
    });
  });

  function createTableQueryMock(suffix: string, createdBy?: string, updatedBy?: string, createdFutureDate?: boolean, updatedFutureDate?: boolean, status?: string) {
    return {
      id: 'someId' + suffix,
      subject: 'someSubject' + suffix,
      createdBy: createdBy,
      createdOn: createdFutureDate ? '02 March 2030' : '01 February 2026',
      updatedBy: updatedBy,
      updatedOn: updatedFutureDate ? '02 March 2030' : '01 February 2026',
      status: status
    };
  }

  describe('convertQueriesToTableValues', () => {
    it('convertQueriesToTableValues filters correctly', () => {
      const queryOne = createQueryMock('One', true, true, 'someIdTwo', false, true, true);
      const queryTwo = createQueryMock('Two', false, false, '', true);
      const queryThree = createQueryMock('Three', true, false);
      const queryFour = createQueryMock('Four', false, false, '', false);
      const queries = [queryOne, queryThree, queryTwo, queryFour];
      const final = convertQueriesToTableValues(queries, 'citizenIdamUid');
      expect(final).to.have.length(3);
      expect(final).to.deep.equal([
        createTableQueryMock('Three', 'The Tribunal', 'The Tribunal', false, false, 'Awaiting response'),
        createTableQueryMock('Two', 'You', 'The Tribunal', false, true, 'Closed'),
        createTableQueryMock('Four', 'Previous representative', 'Previous representative', false, false, 'Awaiting response')
      ]);
    });
  });

  describe('getViewMessagesPage', () => {
    it('getViewMessagesPage renders with empty table if no queries', () => {
      getViewMessagesPage(req as Request, res as Response, next);

      expectRenderedCalledOnceWithArgs(renderStub, 'query-management/view-messages.njk', {
        previousPage: paths.common.overview,
        citizenQueries: []
      });
    });

    it('getViewMessagesPage renders with non-empty table if queries', () => {
      const citizenQueries = [createQueryMock('One'), createQueryMock('Two')];
      const lrQueries = [createQueryMock('Three')];
      req.session.appeal.qmLegalRepresentativeQueries = { roleOnCase: '', caseMessages: citizenQueries };
      getViewMessagesPage(req as Request, res as Response, next);

      const citizenTable = convertQueriesToTableValues(citizenQueries, 'someIdamId');
      expectRenderedCalledOnceWithArgs(renderStub, 'query-management/view-messages.njk', {
        previousPage: paths.common.overview,
        citizenQueries: citizenTable
      });
    });

    it('catches error if thrown', () => {
      const error = new Error('the error');
      renderStub.throws(error);

      getViewMessagesPage(req as Request, res as Response, next);

      expect(next.calledOnceWith(error)).to.equal(true);
    });
  });

  describe('formatQueryForView', () => {
    it('returns same object if no values to format', () => {
      const query: QmQuery = createQueryMock('', true, false, '', true);
      query.createdOn = undefined;
      query.createdBy = undefined;
      query.messageHeading = 'Tribunal response';
      const newQ = formatQueryForView(query, 'citizenIdamUid');

      expect(newQ).to.deep.equal(query);
    });

    it('returns formatted object if values to format', () => {
      const query: QmQuery = createQueryMock('', true, false, '', true);
      query.hearingDate = '2020-10-01';
      query.createdOn = new Date(2019, 10, 11).toISOString();
      query.createdBy = 'citizenIdamUid';
      query.isHmctsStaff = 'No';
      const newQ = formatQueryForView(query, 'citizenIdamUid');

      expect(newQ).to.not.deep.equal(query);
      expect(newQ.id).to.equal(query.id);
      expect(newQ.body).to.equal(query.body);
      expect(newQ.name).to.not.equal(query.name);
      expect(newQ.name).to.equal('You');
      expect(newQ.subject).to.equal(query.subject);
      expect(newQ.createdBy).to.equal(query.createdBy);
      expect(newQ.createdOn).to.not.equal(query.createdOn);
      expect(newQ.createdOn).to.equal('11 November 2019');
      expect(newQ.attachments).to.equal(query.attachments);
      expect(newQ.messageHeading).to.equal('Your follow-up message');
      expect(newQ.isHearingRelated).to.equal(query.isHearingRelated);
      expect(newQ.hearingDate).to.not.equal(query.hearingDate);
      expect(newQ.hearingDate).to.equal('01 October 2020');
      expect(newQ.isClosed).to.equal(query.isClosed);
      expect(newQ.parentId).to.equal(query.parentId);
    });
  });

  describe('getViewMessagePage', () => {
    const queryOne = createQueryMock('One', true, true, 'someIdTwo', false, true, true);
    const queryTwo = createQueryMock('Two', true, false, '', true);
    const queryThree = createQueryMock('Three', false);
    const queries = [queryOne, queryThree, queryTwo];
    it('getViewMessagePage redirects to viewMessages if no valid parent query', () => {
      req.session.appeal.messageSubject = 'someValue';
      req.session.appeal.messageDetails = 'someValue';
      req.session.appeal.messageDocs = [makeFileMock('')];
      req.session.appeal.hearingDate = hearingDate;
      req.session.appeal.isHearingRelated = 'Yes';

      getViewMessagePage(req as Request, res as Response, next);

      expect(req.session.appeal.messageSubject).to.be.undefined;
      expect(req.session.appeal.messageDetails).to.be.undefined;
      expect(req.session.appeal.messageDocs).to.be.undefined;
      expect(req.session.appeal.hearingDate).to.be.undefined;
      expect(req.session.appeal.isHearingRelated).to.be.undefined;

      expect(renderStub).to.not.be.called;
      expect(redirectStub).to.be.calledOnceWith(paths.common.viewMessages);
    });

    it('getViewMessagePage renders to page if valid parent query One', () => {
      req.session.appeal.qmLegalRepresentativeQueries = { roleOnCase: '', caseMessages: queries };
      req.params.id = queryOne.id;
      getViewMessagePage(req as Request, res as Response, next);

      expect(redirectStub).to.not.be.called;
      expectRenderedCalledOnceWithArgs(renderStub, 'query-management/view-message.njk', {
        'childrenQueries': [],
        'closeMessagePath': '/close-message/' + queryOne.id,
        'closedMessageDate': '02 March 2030',
        'followUpPath': '/follow-up-message-permission/' + queryOne.id,
        'includeFollowUp': true,
        'latestChildStatus': 'Closed',
        'parentQuery': formatQueryForView(queryOne, 'citizenIdamUid'),
        'previousPage': '/view-messages'
      });
    });

    it('getViewMessagePage renders to page if valid parent query Two', () => {
      req.session.appeal.qmLegalRepresentativeQueries = { roleOnCase: '', caseMessages: queries };
      req.params.id = queryTwo.id;
      getViewMessagePage(req as Request, res as Response, next);

      expect(redirectStub).to.not.be.called;
      expectRenderedCalledOnceWithArgs(renderStub, 'query-management/view-message.njk', {
        'childrenQueries': [formatQueryForView(queryOne, 'citizenIdamUid')],
        'closeMessagePath': '/close-message/' + queryTwo.id,
        'closedMessageDate': '02 March 2030',
        'followUpPath': '/follow-up-message-permission/' + queryTwo.id,
        'includeFollowUp': true,
        'latestChildStatus': 'Closed',
        'parentQuery': formatQueryForView(queryTwo, 'citizenIdamUid'),
        'previousPage': '/view-messages'
      });
    });

    it('getViewMessagePage renders to page if valid parent query Three', () => {
      req.session.appeal.qmLegalRepresentativeQueries = { roleOnCase: '', caseMessages: queries };
      req.params.id = queryThree.id;
      getViewMessagePage(req as Request, res as Response, next);

      expect(redirectStub).to.not.be.called;
      expectRenderedCalledOnceWithArgs(renderStub, 'query-management/view-message.njk', {
        'childrenQueries': [],
        'responseByDate': '11 February 2026',
        'closeMessagePath': '/close-message/' + queryThree.id,
        'followUpPath': '/follow-up-message-permission/' + queryThree.id,
        'includeFollowUp': true,
        'latestChildStatus': 'Awaiting response',
        'parentQuery': formatQueryForView(queryThree, 'citizenIdamUid'),
        'previousPage': '/view-messages'
      });
    });

    it('catches error if thrown', () => {
      const error = new Error('the error');
      renderStub.throws(error);

      req.session.appeal.qmLegalRepresentativeQueries = { roleOnCase: '', caseMessages: queries };
      req.params.id = queryThree.id;

      getViewMessagePage(req as Request, res as Response, next);

      expect(next.calledOnceWith(error)).to.equal(true);
    });
  });

  describe('setupViewMessageController', () => {
    it('should setup the routes', () => {
      const routerGetStub: sinon.SinonStub = sandbox.stub(express.Router, 'get');

      setupViewMessageController([]);
      expect(routerGetStub.calledWith(paths.common.viewMessages, [], getViewMessagesPage)).to.equal(true);
      expect(routerGetStub.calledWith(paths.common.viewMessage, [], getViewMessagePage)).to.equal(true);
    });
  });
});