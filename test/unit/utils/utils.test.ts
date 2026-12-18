import { Request, Response } from 'express';
import LaunchDarklyService from '../../../app/service/launchDarkly-service';
import Logger from '../../../app/utils/logger';
import {
  asBooleanValue,
  documentIdToDocStoreUrl,
  formatTextForCYA,
  formatWitnessName,
  getApplicationType,
  getFtpaApplicantType,
  getLatestRequestFeeRemissionEventHistory,
  getLatestRequestFeeRemissionEventHistoryWithRefundEnabled,
  getLatestUpdateRemissionDecisionsEventHistory,
  getLatestUpdateTribunalDecisionHistory,
  getStateName,
  getValidQuestionNr,
  handleNlrStatementValidation,
  hasPendingTimeExtension,
  isRemissionDecisionDecided,
  isUpdateTribunalDecide,
  isUpdateTribunalDecideWithRule31,
  isUpdateTribunalDecideWithRule32,
  nowAppealDate,
  toIsoDate
} from '../../../app/utils/utils';
import { expect, sinon } from '../../utils/testUtils';

describe('utils', () => {

  let sandbox: sinon.SinonSandbox;
  let req: Partial<Request>;
  let res: Partial<Response>;
  let renderStub: sinon.SinonStub;
  const logger: Logger = new Logger();

  beforeEach(() => {
    sandbox = sinon.createSandbox();
    const redirectStub = sandbox.stub();
    renderStub = sandbox.stub();
    res = {
      redirect: redirectStub,
      render: renderStub,
      send: sandbox.stub()
    } as Partial<Response>;
    req = {
      body: {},
      cookies: {},
      session: {
        appeal: {
          application: {},
          caseBuilding: {},
          reasonsForAppeal: {}
        }
      },
      idam: {
        userDetails: {
          forename: 'forename',
          surname: 'surname',
          uid: 'appellant'
        }
      },
      app: {
        locals: {
          logger
        }
      } as any
    } as unknown as Partial<Request>;

  });

  afterEach(() => {
    sandbox.restore();
    LaunchDarklyService.close();
  });

  describe('asBooleanValue', () => {
    it('should be true', () => {
      expect(asBooleanValue(1)).to.equal(true);
      expect(asBooleanValue('1')).to.equal(true);
      expect(asBooleanValue('true')).to.equal(true);
      expect(asBooleanValue('True')).to.equal(true);
      expect(asBooleanValue('TRUE')).to.equal(true);
      expect(asBooleanValue('yes')).to.equal(true);
      expect(asBooleanValue('Yes')).to.equal(true);
      expect(asBooleanValue('YES')).to.equal(true);
      expect(asBooleanValue('on')).to.equal(true);
      expect(asBooleanValue('On')).to.equal(true);
      expect(asBooleanValue('ON')).to.equal(true);
    });
    it('should be false', () => {
      expect(asBooleanValue(0)).to.equal(false);
      expect(asBooleanValue('0')).to.equal(false);
      expect(asBooleanValue('false')).to.equal(false);
      expect(asBooleanValue('False')).to.equal(false);
      expect(asBooleanValue('FALSE')).to.equal(false);
      expect(asBooleanValue('no')).to.equal(false);
      expect(asBooleanValue('No')).to.equal(false);
      expect(asBooleanValue('NO')).to.equal(false);
      expect(asBooleanValue('off')).to.equal(false);
      expect(asBooleanValue('Off')).to.equal(false);
      expect(asBooleanValue('OFF')).to.equal(false);
    });
    it('should be false if its null or undefined', () => {
      expect(asBooleanValue(null)).to.equal(false);
      expect(asBooleanValue(undefined)).to.equal(false);
    });

    it('should be false for special cases', () => {
      expect(asBooleanValue('')).to.equal(false);
      expect(asBooleanValue('undefined')).to.equal(false);
      expect(asBooleanValue('null')).to.equal(false);
    });

    it('should not transform booleans', () => {
      expect(asBooleanValue(true)).to.equal(true);
      expect(asBooleanValue(false)).to.equal(false);
    });
  });

  describe('nowAppealDate', () => {
    it('gets an appeal date for today', () => {
      const month = new Date().getMonth() + 1;
      expect(nowAppealDate().year).to.equal(new Date().getFullYear().toString(10));
      expect(nowAppealDate().month).to.equal(month.toString(10));
      expect(nowAppealDate().day).to.equal(new Date().getDate().toString(10));
    });
  });

  describe('toIsoDate', () => {
    it('converts date correctly', () => {
      expect(toIsoDate({ year: '2020', month: '1', day: '1' })).to.equal('2020-01-01');
      expect(toIsoDate({ year: '2020', month: '12', day: '30' })).to.equal('2020-12-30');
    });

    it('handles leap year', () => {
      expect(toIsoDate({ year: '2020', month: '2', day: '29' })).to.equal('2020-02-29');
    });

    it('handles summer time year', () => {
      expect(toIsoDate({ year: '2020', month: '3', day: '30' })).to.equal('2020-03-30');
    });
  });

  describe('hasPendingTimeExtension', () => {
    const pendingApplication: Collection<MakeAnApplication>[] = [{
      id: '2',
      value: {
        applicant: 'Appellant',
        applicantRole: 'citizen',
        date: '2021-07-15',
        decision: 'Pending',
        details: 'my details',
        state: 'awaitingReasonsForAppeal',
        type: 'Time extension',
        evidence: []
      }
    }];
    const refusedApplication: Collection<MakeAnApplication>[] = [{
      id: '1',
      value: {
        applicant: 'Appellant',
        applicantRole: 'citizen',
        date: '2021-07-10',
        decision: 'Refused',
        decisionDate: '2021-07-12',
        decisionMaker: 'Tribunal Caseworker',
        decisionReason: 'reason why',
        details: 'my details',
        state: 'awaitingReasonsForAppeal',
        type: 'Time extension',
        evidence: []
      }
    }];
    it('does not have inflight appeals if no time extensions', () => {
      const inflightTimeExtension = hasPendingTimeExtension({
        timeExtensions: [],
        appealStatus: 'currentState'
      } as Appeal);
      expect(inflightTimeExtension).to.equal(false);
    });

    it('does not have inflight appeals if previous time extensions are not set', () => {
      const inflightTimeExtension = hasPendingTimeExtension({
        appealStatus: 'currentState'
      } as Appeal);
      expect(inflightTimeExtension).to.equal(false);
    });

    it('does not have inflight appeals if previous time extension for different state', () => {
      const inflightTimeExtension = hasPendingTimeExtension({
        timeExtensions: [{
          type: 'Time Extension',
          state: 'oldState'
        } as Partial<TimeExtension>],
        appealStatus: 'currentState'
      } as Appeal);
      expect(inflightTimeExtension).to.equal(false);
    });

    it('should return default value if undefined', () => {
      const inflightTimeExtension = hasPendingTimeExtension({} as Appeal);
      expect(inflightTimeExtension).to.equal(false);
    });

    it('does not have inflight appeals', () => {
      const inflightTimeExtension = hasPendingTimeExtension(
        {
          makeAnApplications: refusedApplication
        } as Appeal);
      expect(inflightTimeExtension).to.equal(false);
    });

    it('has inflight appeal', () => {
      const inflightTimeExtension = hasPendingTimeExtension({
        makeAnApplications: pendingApplication
      } as Appeal);
      expect(inflightTimeExtension).to.equal(true);
    });
  });

  describe('formatTextForCYA', () => {
    it('converts \n to <br/>', () => {
      const actualText = formatTextForCYA('A_string\nwith_a_new_line');
      expect(actualText).to.equal('A_string<br />\nwith_a_new_line');
    });

    it('converts spaces', () => {
      const actualText = formatTextForCYA('A string');
      expect(actualText).to.equal('A&nbsp;string');
    });

    it('converts indents', () => {
      const actualText = formatTextForCYA('A string\n  with an indent');
      expect(actualText).to.equal('A&nbsp;string<br />\n&nbsp;&nbsp;with&nbsp;an&nbsp;indent');
    });
  });

  describe('getApplicationType', () => {
    it('Valid type', () => {
      expect(getApplicationType('Judge\'s review of application decision')).to.include({
        code: 'askJudgeReview',
        type: 'Judge\'s review of application decision'
      });
      expect(getApplicationType('Other')).to.include({ code: 'askSomethingElse', type: 'Other' });
    });

    it('Invalid type', () => {
      expect(getApplicationType('INVALID')).to.be.undefined;
      expect(getApplicationType('INVALID') || 'none').to.equal('none');
    });
  });

  describe('getFtpaApplicantType', () => {
    it('getFtpaApplicantType should return appellant in ftpa decided state', () => {
      req.session.appeal.ftpaApplicantType = 'appellant';
      req.session.appeal.appealStatus = 'ftpaDecided';
      expect(getFtpaApplicantType(req.session.appeal)).to.eq('appellant');
    });

    it('getFtpaApplicantType should return respondent in ftpa decided state', () => {
      req.session.appeal.ftpaApplicantType = 'respondent';
      req.session.appeal.appealStatus = 'ftpaDecided';
      expect(getFtpaApplicantType(req.session.appeal)).to.eq('respondent');
    });

    it('getFtpaApplicantType should return appellant in ftpa submitted state', () => {
      req.session.appeal.ftpaRespondentApplicationDate = '2022-01-01';
      req.session.appeal.ftpaAppellantApplicationDate = '2022-01-02';
      req.session.appeal.appealStatus = 'ftpaSubmitted';
      expect(getFtpaApplicantType(req.session.appeal)).to.eq('appellant');
    });

    it('getFtpaApplicantType should return respondent in ftpa submitted state', () => {
      req.session.appeal.ftpaRespondentApplicationDate = '2022-01-02';
      req.session.appeal.ftpaAppellantApplicationDate = '2022-01-01';
      req.session.appeal.appealStatus = 'ftpaSubmitted';
      expect(getFtpaApplicantType(req.session.appeal)).to.eq('respondent');
    });

    it('getFtpaApplicantType should return appellant in ftpa submitted state', () => {
      req.session.appeal.ftpaRespondentApplicationDate = '2022-01-01';
      req.session.appeal.ftpaAppellantApplicationDate = '2022-01-01';
      req.session.appeal.appealStatus = 'ftpaSubmitted';
      expect(getFtpaApplicantType(req.session.appeal)).to.eq('appellant');
    });

    it('getFtpaApplicantType should return appellant in ftpa submitted state', () => {
      req.session.appeal.ftpaAppellantApplicationDate = '2022-01-02';
      req.session.appeal.appealStatus = 'ftpaSubmitted';
      expect(getFtpaApplicantType(req.session.appeal)).to.eq('appellant');
    });

    it('getFtpaApplicantType should return respondent in ftpa submitted state', () => {
      req.session.appeal.ftpaRespondentApplicationDate = '2022-01-02';
      req.session.appeal.appealStatus = 'ftpaSubmitted';
      expect(getFtpaApplicantType(req.session.appeal)).to.eq('respondent');
    });

    it('getFtpaApplicantType should return undefined in ftpa submitted state', () => {
      req.session.appeal.appealStatus = 'ftpaSubmitted';
      expect(getFtpaApplicantType(req.session.appeal)).to.be.undefined;
      expect(getFtpaApplicantType(req.session.appeal) || 'none').to.eq('none');
    });

    it('documentIdToDocStoreUrl should retrieve the doc store url using key', () => {
      const documentMap: DocumentMap[] = [
        { id: '00000000-0000-0000-0000-000000000000', url: 'http://someDocumentUrl/' }
      ];
      const result = documentIdToDocStoreUrl('00000000-0000-0000-0000-000000000000', documentMap);
      expect(result).to.be.a('string');
      expect(result).to.equal('http://someDocumentUrl/');
    });

  });

  describe('isUpdateTribunalDecide isUpdateTribunalDecideWithRule31 isUpdateTribunalDecideWithRule32', () => {
    const history = [
      {
        'id': 'updateTribunalDecision',
        'createdDate': '2024-03-07T15:36:26.099'
      }
    ] as HistoryEvent[];

    beforeEach(() => {
      req.session.appeal.history = history;
      req.session.appeal.appealStatus = 'decided';
    });

    it('isUpdateTribunalDecide should return true if match the condition', () => {
      expect(isUpdateTribunalDecide(req as Request, true)).to.eq(true);
    });

    it('isUpdateTribunalDecide should return false if no history of updateTribunalDecision', () => {
      req.session.appeal.history = [
        {
          'id': 'sendDecisionAndReasons',
          'createdDate': '2024-03-07T15:36:26.099'
        }
      ] as HistoryEvent[];
      expect(isUpdateTribunalDecide(req as Request, true)).to.eq(false);
    });

    it('isUpdateTribunalDecideWithRule31 should return true if match the condition', () => {
      req.session.appeal.updateTribunalDecisionList = 'underRule31';
      expect(isUpdateTribunalDecideWithRule31(req as Request, true)).to.eq(true);
    });

    it('isUpdateTribunalDecideWithRule31 should return false if the rule is not 31', () => {
      req.session.appeal.updateTribunalDecisionList = 'underRule32';
      expect(isUpdateTribunalDecideWithRule31(req as Request, true)).to.eq(false);
    });

    it('isUpdateTribunalDecideWithRule32 should return true if match the condition', () => {
      req.session.appeal.updateTribunalDecisionList = 'underRule32';
      expect(isUpdateTribunalDecideWithRule32(req as Request, true)).to.eq(true);
    });

    it('isUpdateTribunalDecideWithRule32 should return false if the rule is not 32', () => {
      req.session.appeal.updateTribunalDecisionList = 'underRule31';
      expect(isUpdateTribunalDecideWithRule32(req as Request, true)).to.eq(false);
    });
  });

  describe('getLatestUpdateTribunalDecisionHistory', () => {
    const history = [
      {
        'id': 'updateTribunalDecision',
        'createdDate': '2024-03-07T11:36:26.099'
      },
      {
        'id': 'updateTribunalDecision',
        'createdDate': '2024-03-01T14:36:26.099'
      },
      {
        'id': 'updateTribunalDecision',
        'createdDate': '2024-03-07T16:36:26.099'
      },
      {
        'id': 'sendDecisionAndReasons',
        'createdDate': '2024-03-01T15:36:26.099'
      }
    ] as HistoryEvent[];

    beforeEach(() => {
      req.session.appeal.history = history;
      req.session.appeal.appealStatus = 'decided';
    });

    it('getLatestUpdateTribunalDecisionHistory should return latest updated tribunal history', () => {
      expect(getLatestUpdateTribunalDecisionHistory(req as Request, true)).to.deep.equal({
        'id': 'updateTribunalDecision',
        'createdDate': '2024-03-07T16:36:26.099'
      });
    });

    it('getLatestUpdateTribunalDecisionHistory should return null if there is no updated tribunal history', () => {
      req.session.appeal.history = [
        {
          'id': 'sendDecisionAndReasons',
          'createdDate': '2024-03-01T15:36:26.099'
        }
      ] as HistoryEvent[];
      expect(getLatestUpdateTribunalDecisionHistory(req as Request, true)).to.be.null;
      expect(getLatestUpdateTribunalDecisionHistory(req as Request, true) || 'none').to.eq('none');
    });
  });

  describe('Remission decision utils', () => {
    it('isRemissionDecisionDecided', () => {
      const { appeal } = req.session;
      const testData = [
        {
          history: undefined,
          remissionDecision: 'approved',
          expectedResponse: false,
          description: 'False'
        },
        {
          history: undefined,
          remissionDecision: undefined,
          expectedResponse: false,
          description: 'False'
        },
        {
          history: [
            {
              'id': 'recordRemissionDecision',
              'createdDate': '2024-03-07T15:36:26.099'
            }
          ] as HistoryEvent[],
          remissionDecision: undefined,
          expectedResponse: false,
          description: 'False'
        },
        {
          history: [
            {
              'id': 'recordRemissionDecision',
              'createdDate': '2024-03-07T15:36:26.099'
            }
          ] as HistoryEvent[],
          remissionDecision: 'approved',
          expectedResponse: true,
          description: 'True'
        }
      ];

      testData.forEach(({
                          history,
                          remissionDecision,
                          expectedResponse,
                          description
                        }) => {
        it(`should be ${description}`, () => {
          appeal.application.remissionDecision = remissionDecision;
          appeal.history = history;
          expect(isRemissionDecisionDecided(req as Request, true)).to.deep.equal(expectedResponse);
        });
      });
    });

    it('getLatestUpdateRemissionDecisionsEventHistory', () => {
      const { appeal } = req.session;
      appeal.application.remissionDecision = 'approved';
      appeal.history = [
        {
          'id': 'recordRemissionDecision',
          'createdDate': '2024-03-07T15:36:26.099'
        },
        {
          'id': 'recordRemissionDecision',
          'createdDate': '2024-04-07T15:36:26.099'
        },
        {
          'id': 'updateTribunalDecision',
          'createdDate': '2024-03-07T15:36:26.099'
        }
      ] as HistoryEvent[];

      const latestHistoryEvent = getLatestUpdateRemissionDecisionsEventHistory(req as Request, true);
      expect(latestHistoryEvent.id).to.deep.equal('recordRemissionDecision');
      expect(latestHistoryEvent.createdDate).to.deep.equal('2024-04-07T15:36:26.099');
    });

    it('getLatestRequestFeeRemissionEventHistory', () => {
      const { appeal } = req.session;
      appeal.application.refundRequested = true;
      appeal.history = [
        {
          'id': 'requestFeeRemission',
          'createdDate': '2024-03-07T15:36:26.099'
        },
        {
          'id': 'requestFeeRemission',
          'createdDate': '2024-04-07T15:36:26.099'
        },
        {
          'id': 'updateTribunalDecision',
          'createdDate': '2024-03-07T15:36:26.099'
        }
      ] as HistoryEvent[];

      const latestHistoryEvent = getLatestRequestFeeRemissionEventHistory(req as Request);
      expect(latestHistoryEvent.id).to.deep.equal('requestFeeRemission');
      expect(latestHistoryEvent.createdDate).to.deep.equal('2024-04-07T15:36:26.099');
    });

    it('getLatestRequestFeeRemissionEventHistoryWithRefundEnabled should return latest event if remission decision is not decided', () => {
      const { appeal } = req.session;
      appeal.application.refundRequested = true;
      appeal.history = [
        {
          'id': 'requestFeeRemission',
          'createdDate': '2024-03-07T15:36:26.099'
        },
        {
          'id': 'requestFeeRemission',
          'createdDate': '2024-04-07T15:36:26.099'
        },
        {
          'id': 'updateTribunalDecision',
          'createdDate': '2024-03-07T15:36:26.099'
        }
      ] as HistoryEvent[];

      const latestHistoryEvent = getLatestRequestFeeRemissionEventHistoryWithRefundEnabled(req as Request);
      expect(latestHistoryEvent.id).to.deep.equal('requestFeeRemission');
      expect(latestHistoryEvent.createdDate).to.deep.equal('2024-04-07T15:36:26.099');
    });

    it('getLatestRequestFeeRemissionEventHistoryWithRefundEnabled should return null if remission decision is decided', () => {
      const { appeal } = req.session;
      appeal.application.refundRequested = true;
      appeal.application.remissionDecision = 'approved';
      appeal.history = [
        {
          'id': 'requestFeeRemission',
          'createdDate': '2024-03-07T15:36:26.099'
        },
        {
          'id': 'recordRemissionDecision',
          'createdDate': '2024-04-07T15:36:26.099'
        }
      ] as HistoryEvent[];

      const latestHistoryEvent = getLatestRequestFeeRemissionEventHistoryWithRefundEnabled(req as Request);
      expect(latestHistoryEvent).to.be.null;
      expect(latestHistoryEvent || 'none').to.equal('none');
    });
  });

  describe('formatWitnessName', () => {

    it('should correctly format when family name is given', async () => {
      const witnessName: WitnessName = {
        'witnessGivenNames': 'GivenName1 GivenName2',
        'witnessFamilyName': 'FamilyName'
      };
      const witnessNameFormatted: String = formatWitnessName(witnessName);
      const expected = 'GivenName1 GivenName2 FamilyName';
      expect(witnessNameFormatted).to.equals(expected);
    });

    it('should correctly format when family name is not given', async () => {
      const witnessName: WitnessName = {
        'witnessGivenNames': 'GivenName1 GivenName2'
      };
      const witnessNameFormatted: String = formatWitnessName(witnessName);
      const expected = 'GivenName1 GivenName2';
      expect(witnessNameFormatted).to.equals(expected);
    });
  });

  describe('getStateName', () => {
    it('should return the state name for a valid state id', () => {
      expect(getStateName('appealStarted')).to.equal('Appeal started');
      expect(getStateName('appealSubmitted')).to.equal('Appeal submitted');
      expect(getStateName('awaitingReasonsForAppeal')).to.equal('Awaiting reasons for appeal');
      expect(getStateName('decided')).to.equal('Decided');
    });

    it('should return the state id when state is not found', () => {
      expect(getStateName('unknownState')).to.equal('unknownState');
    });
  });

  describe('handleNlrStatementValidation', () => {
    const renderArgs: RenderArgs = {
      renderPath: 'some-template',
      renderObj: {}
    };
    it('should return true if statement is valid as nlr', () => {
      req.body = { nlrStatement: 'nlr' };
      const result = handleNlrStatementValidation(req as Request, res as Response, renderArgs);
      expect(renderStub.called).to.equal(false);
      expect(req.session.appeal.hasNlrSubmitted).to.equal('Yes');
      expect(result).to.equal(true);
    });

    it('should return true if statement is valid as appellant', () => {
      req.body = { nlrStatement: 'appellant' };
      const result = handleNlrStatementValidation(req as Request, res as Response, renderArgs);
      expect(renderStub.called).to.equal(false);
      expect(req.session.appeal.hasNlrSubmitted).to.be.undefined;
      expect(req.session.appeal.hasNlrSubmitted || 'none').to.equal('none');
      expect(result).to.equal(true);
    });

    it('should return false and render page with error if statement is invalid', () => {
      const result = handleNlrStatementValidation(req as Request, res as Response, renderArgs);
      expect(renderStub.calledOnce).to.equal(true);
      const expectedError = {
        'href': '#nlrStatement',
        'key': 'nlrStatement',
        'text': 'You must select one of the options under the Non-legal representative statement of truth as you have a non-legal representative on this case'
      };
      expectRenderedCalledWithArgs(renderStub, 'some-template', {
        errors: { nlrStatement: expectedError },
        errorList: [expectedError]
      });
      expect(result).to.equal(false);
      expect(req.session.appeal.hasNlrSubmitted).to.be.undefined;
      expect(req.session.appeal.hasNlrSubmitted || 'none').to.equal('none');
    });
  });

  describe('getValidQuestionNr', () => {
    const buildReq = (id: string, questions: string[] = ['Question 1', 'Question 2', 'Question 3']) => ({
      params: { id },
      session: {
        appeal: {
          draftClarifyingQuestionsAnswers: questions
        }
      }
    } as unknown as Request);

    it('should return the question number when ID is valid', () => {
      expect(getValidQuestionNr(buildReq('1'))).to.equal(1);
      expect(getValidQuestionNr(buildReq('3'))).to.equal(3);
    });

    ['0', '4', '2abc', 'abc', '-1', '1.0', '', '1/../../cases-list', undefined].forEach((invalidId) => {
      it(`should return null on question ID ${JSON.stringify(invalidId)}`, () => {
        expect(getValidQuestionNr(buildReq(invalidId))).to.equal(null);
      });
    });

    it('should return null when there are no draft questions', () => {
      expect(getValidQuestionNr(buildReq('1', []))).to.equal(null);
      const req = { params: { id: '1' }, session: { appeal: {} } } as unknown as Request;
      expect(getValidQuestionNr(req)).to.equal(null);
    });
  });
});
