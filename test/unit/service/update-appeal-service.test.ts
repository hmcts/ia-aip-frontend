import axios from 'axios';
import { Request } from 'express';
import session from 'express-session';
import { FEATURE_FLAGS } from '../../../app/data/constants';
import { Events } from '../../../app/data/events';
import { States } from '../../../app/data/states';
import { AuthenticationService } from '../../../app/service/authentication-service';
import { CcdService } from '../../../app/service/ccd-service';
import { DocumentManagementService } from '../../../app/service/document-management-service';
import IdamService from '../../../app/service/idam-service';
import LaunchDarklyService from '../../../app/service/launchDarkly-service';
import S2SService from '../../../app/service/s2s-service';
import { SystemAuthenticationService } from '../../../app/service/system-authentication-service';
import UpdateAppealService from '../../../app/service/update-appeal-service';
import { expect, sinon } from '../../utils/testUtils';

describe('update-appeal-service', () => {
  let sandbox: sinon.SinonSandbox;
  let ccdServiceMock: sinon.SinonMock;
  let req: Partial<Request>;
  let ccdService: Partial<CcdService>;
  let idamService: Partial<IdamService>;
  let s2sService: Partial<S2SService>;
  let authenticationService: AuthenticationService;
  let systemAuthenticationService: SystemAuthenticationService;
  let updateAppealService: UpdateAppealService;
  let expectedCaseData: Partial<CaseData>;
  let documentManagementService: DocumentManagementService;

  const userId = 'userId';
  const userToken = 'userToken';
  const serviceToken = 'serviceToken';
  const caseId = 'caseId';
  const appealReferenceNumber = 'PA/1234/2022';
  const ccdReferenceNumberForDisplay = '1111 2222 3333 4444';

  beforeEach(async () => {
    sandbox = sinon.createSandbox();
    idamService = new IdamService();
    s2sService = {
      getServiceToken: sandbox.stub().resolves(serviceToken)
    };
    authenticationService = new AuthenticationService(idamService as IdamService, s2sService as S2SService);
    ccdService = new CcdService();

    ccdServiceMock = sandbox.mock(ccdService);

    sandbox.stub(idamService, 'getUserToken').returns(userToken);
    sandbox.stub(axios, 'post')
      .withArgs('S2S_URL/lease')
      .resolves({ data: serviceToken });
    sandbox.stub(LaunchDarklyService.prototype, 'getVariation')
      .withArgs(req as Request, FEATURE_FLAGS.CARD_PAYMENTS, false).resolves(false);
    documentManagementService = new DocumentManagementService(authenticationService);
    systemAuthenticationService = new SystemAuthenticationService();

    updateAppealService = new UpdateAppealService(ccdService as CcdService, authenticationService, systemAuthenticationService, null, documentManagementService);
    req = {
      idam: {
        userDetails: {
          uid: userId,
          name: 'name',
          given_name: 'given',
          family_name: 'family'
        }
      },
      session: {
        appeal: {}
      }
    } as Partial<Request>;

    expectedCaseData = {
      'appealType': 'protection',
      'appellantInUk': 'undefined',
      'hasSponsor': 'No',
      'sponsorGivenNames': 'ABC XYZ',
      'sponsorFamilyName': 'ABC XYZ',
      'sponsorNameForDisplay': 'ABC XYZ',
      'sponsorAuthorisation': 'ABC XYZ',
      'outsideUkWhenApplicationMade': 'No',
      'gwfReferenceNumber': '',
      'dateClientLeaveUk': '2022-02-19',
      'journeyType': 'aip',
      'homeOfficeReferenceNumber': 'A1234567',
      'appealReferenceNumber': 'PA/1234/2022',
      'ccdReferenceNumberForDisplay': '1111 2222 3333 4444',
      'homeOfficeDecisionDate': '2019-01-02',
      'appellantFamilyName': 'Pedro',
      'appellantGivenNames': 'Jimenez',
      'appellantDateOfBirth': '1990-03-21',
      'appellantNationalities': [{ 'id': '0f583a62-e98a-4a76-abe2-130ad5547726', 'value': { 'code': 'AF' } }],
      'appellantHasFixedAddress': 'Yes',
      'appellantAddress': {
        'County': '',
        'Country': 'United Kingdom',
        'PostCode': 'W1W 7RT',
        'PostTown': 'LONDON',
        'AddressLine1': '123 An Address',
        'AddressLine2': ''
      },
      'submissionOutOfTime': 'Yes',
      'recordedOutOfTimeDecision': 'No',
      'applicationOutOfTimeExplanation': 'An Explanation on why this appeal was late',
      'applicationOutOfTimeDocument': {
        'document_url': 'http://dm-store:4506/documents/9f788e06-cc7d-4bf9-8d73-418b5fdcf891',
        'document_filename': '1580296112615-evidence-file.jpeg',
        'document_binary_url': 'http://dm-store:4506/documents/9f788e06-cc7d-4bf9-8d73-418b5fdcf891/binary',
        'dateUploaded': '2020-01-01'
      },
      'subscriptions': [{
        'id': '7166f13d-1f99-4323-9459-b22a8325db9d',
        'value': {
          'subscriber': 'appellant',
          'email': 'email@example.net',
          'wantsSms': 'Yes',
          'mobileNumber': '07123456789',
          'wantsEmail': 'Yes'
        }
      }],
      'reasonsForAppealDecision': 'I\'ve decided to appeal because ...',
      'reasonsForAppealDateUploaded': '2020-01-02',
      'reasonsForAppealDocuments': [{
        'id': 'f29cde8d-e407-4ed1-8137-0eb2f9b3cc42',
        'value': {
          document: {
            'document_url': 'http://dm-store:4506/documents/f29cde8d-e407-4ed1-8137-0eb2f9b3cc42',
            'document_filename': '1580296112615-supporting-evidence-file.jpeg',
            'document_binary_url': 'http://dm-store:4506/documents/f29cde8d-e407-4ed1-8137-0eb2f9b3cc42/binary'
          }
        }
      }
      ],
      'respondentDocuments': [
        {
          'id': '1',
          'value': {
            'tag': 'respondentEvidence',
            'document': {
              'document_url': 'http://dm-store:4506/documents/086bdfd6-b0cc-4405-8332-cf1288f38aa2',
              'document_filename': 'Screenshot.png',
              'document_binary_url': 'http://dm-store:4506/documents/086bdfd6-b0cc-4405-8332-cf1288f38aa2/binary'
            },
            'description': 'Screenshot of evidence',
            'dateUploaded': '2020-02-21'
          }
        }
      ],
      'timeExtensions': [
        {
          id: '2',
          value: {
            decisionReason: 'Time extension has been granted',
            decision: 'granted',
            requestDate: '2020-01-01',
            reason: 'first reason',
            status: 'completed',
            evidence: [],
            state: 'awaitingReasonsForAppeal'
          }
        },
        {
          id: '1',
          value: {
            requestDate: '2020-01-02',
            reason: 'some reason',
            status: 'inProgress',
            state: 'awaitingReasonsForAppeal',
            evidence: [{
              value: {
                'document_url': 'http://dm-store:4506/documents/086bdfd6-b0cc-4405-8332-cf1288f38aa2',
                'document_filename': 'expected_time_extension_evidence.png',
                'document_binary_url': 'http://dm-store:4506/documents/086bdfd6-b0cc-4405-8332-cf1288f38aa2/binary'
              }
            }]
          }
        }
      ],
      isInterpreterServicesNeeded: 'false',
      isHearingRoomNeeded: 'true',
      isHearingLoopNeeded: 'true',
      hearingCentre: 'birmingham',
      feeUpdateTribunalAction: 'refund',
      feeUpdateReason: 'feeRemissionChanged',
      manageFeeRefundedAmount: '1000',
      manageFeeRequestedAmount: '1500',
      paidAmount: '2000',
      newFeeAmount: '2000',
      previousFeeAmountGbp: '2000'
    };

  });

  afterEach(() => {
    sandbox.restore();
  });

  it('should return the CcdService instance', () => {
    expect(updateAppealService.getCcdService()).to.equal(ccdService);
  });

  it('should return the AuthenticationService instance', () => {
    expect(updateAppealService.getAuthenticationService()).to.equal(authenticationService);
  });
  describe('createNewAppeal', () => {
    const expectedCaseList = [{
      'id': 'newCase456',
      'appealReferenceNumber': '',
      'state': 'appealStarted',
      'appellantGivenNames': '',
      'appellantFamilyName': '',
      'stateName': 'Appeal started'
    }];
    it('should create a new case and populate session and add to casesList if existing', async () => {
      const mockCcdCase = {
        id: 'newCase456',
        state: 'appealStarted',
        case_data: {} as CaseData
      } as CcdCaseDetails;
      const mockAppeal = { ccdCaseId: 'newCase456' } as Appeal;

      ccdServiceMock.expects('createCase')
        .withArgs(req.idam.userDetails, { userToken, serviceToken })
        .resolves(mockCcdCase);

      const mapStub = sandbox.stub(updateAppealService, 'mapCcdCaseToAppeal').returns(mockAppeal);
      const existingCase = {
        'id': 'existingCase124',
        'appealReferenceNumber': 'PA/12345/2022',
        'state': 'appealSubmitted',
        'appellantGivenNames': 'someGivenName',
        'appellantFamilyName': 'someFamilyName',
        'stateName': 'Appeal Submitted'
      };
      req.session.casesList = [existingCase];
      const result = await updateAppealService.createNewAppeal(req as Request);

      expect(req.session.ccdCaseId).to.equal('newCase456');
      expect(req.session.appeal).to.equal(mockAppeal);
      expect(result).to.equal(mockAppeal);
      expect(mapStub).to.have.been.calledWith(mockCcdCase);
      expect(req.session.casesList).to.deep.equal([...expectedCaseList, existingCase]);
    });

    it('should create a new case and populate session and add to casesList if not existing', async () => {
      const mockCcdCase = {
        id: 'newCase456',
        state: 'appealStarted',
        case_data: {} as CaseData
      } as CcdCaseDetails;
      const mockAppeal = { ccdCaseId: 'newCase456' } as Appeal;

      ccdServiceMock.expects('createCase')
        .withArgs(req.idam.userDetails, { userToken, serviceToken })
        .resolves(mockCcdCase);

      const mapStub = sandbox.stub(updateAppealService, 'mapCcdCaseToAppeal').returns(mockAppeal);

      const result = await updateAppealService.createNewAppeal(req as Request);

      expect(req.session.ccdCaseId).to.equal('newCase456');
      expect(req.session.appeal).to.equal(mockAppeal);
      expect(result).to.equal(mockAppeal);
      expect(mapStub).to.have.been.calledWith(mockCcdCase);
      expect(req.session.casesList).to.deep.equal(expectedCaseList);
    });
  });

  describe('deleteDraftAppeal', () => {
    const caseList = [{
      'id': caseId,
      'appealReferenceNumber': '',
      'state': 'appealStarted',
      'appellantGivenNames': '',
      'appellantFamilyName': '',
      'stateName': 'Appeal started'
    }];
    let startUpdateAppealStub: sinon.SinonStub;
    let submitUpdateAppealStub: sinon.SinonStub;
    let microSandbox: sinon.SinonSandbox;
    beforeEach(() => {
      microSandbox = sinon.createSandbox();
      startUpdateAppealStub = microSandbox.stub();
      submitUpdateAppealStub = microSandbox.stub();
      ccdService = {
        startUpdateAppeal: startUpdateAppealStub.resolves({
          event_id: Events.DELETE_DRAFT_APPEAL.id,
          token: userToken
        }),
        submitUpdateAppeal: submitUpdateAppealStub.resolves(),
      };
      updateAppealService = new UpdateAppealService(ccdService as CcdService, authenticationService, systemAuthenticationService, null, documentManagementService);
    });

    afterEach(() => {
      microSandbox.restore();
    });
    it('should submit event and remove case from casesList when present', async () => {
      req.session.casesList = caseList;
      req.params = { id: caseId };
      await updateAppealService.deleteDraftAppeal(req as Request);

      expect(startUpdateAppealStub).to.be.calledOnceWith(userId, caseId, Events.DELETE_DRAFT_APPEAL.id, sinon.match.any);
      expect(submitUpdateAppealStub).to.be.calledOnceWith(userId, caseId, sinon.match.any, sinon.match.any);
      expect(req.session.casesList).to.deep.equal([]);
    });

    it('should submit event and do nothing to casesList when not present', async () => {
      const caseIdNotInList = 'caseIdNotInList';
      req.params = { id: caseIdNotInList };
      req.session.casesList = caseList;
      await updateAppealService.deleteDraftAppeal(req as Request);

      expect(startUpdateAppealStub).to.be.calledOnceWith(userId, caseIdNotInList, Events.DELETE_DRAFT_APPEAL.id, sinon.match.any);
      expect(submitUpdateAppealStub).to.be.calledOnceWith(userId, caseIdNotInList, sinon.match.any, sinon.match.any);
      expect(req.session.casesList).to.deep.equal(caseList);
    });

    it('should submit event and do nothing to casesList when casesList undefined', async () => {
      req.params = { id: caseId };
      req.session.casesList = undefined;
      await updateAppealService.deleteDraftAppeal(req as Request);

      expect(startUpdateAppealStub).to.be.calledOnceWith(userId, caseId, Events.DELETE_DRAFT_APPEAL.id, sinon.match.any);
      expect(submitUpdateAppealStub).to.be.calledOnceWith(userId, caseId, sinon.match.any, sinon.match.any);
      expect(req.session.casesList).to.deep.equal([]);
    });
  });

  describe('loadAppealByCaseId', () => {
    it('should fetch case by id and populate session for no NLR field', async () => {
      const mockCcdCase = {
        id: 'case123',
        state: 'appealStarted',
        case_data: {} as CaseData
      } as CcdCaseDetails;
      const mockAppeal = { ccdCaseId: 'case123' } as Appeal;

      ccdServiceMock.expects('loadCaseById')
        .withArgs(userId, 'case123', { userToken, serviceToken })
        .resolves(mockCcdCase);

      const mapStub = sandbox.stub(updateAppealService, 'mapCcdCaseToAppeal').returns(mockAppeal);

      const result = await updateAppealService.loadAppealByCaseId('case123', req as Request);

      expect(req.session.ccdCaseId).to.equal('case123');
      expect(req.session.appeal).to.equal(mockAppeal);
      expect(req.session.isNonLegalRep).to.equal(false);
      expect(result).to.equal(mockAppeal);
      expect(mapStub).to.have.been.calledWith(mockCcdCase);
    });

    it('should fetch case by id and populate session for non NLR', async () => {
      const mockCcdCase = {
        id: 'case123',
        state: 'appealStarted',
        case_data: { nlrDetails: { idamId: 'someOtherId' } } as CaseData
      } as CcdCaseDetails;
      const mockAppeal = { ccdCaseId: 'case123' } as Appeal;

      ccdServiceMock.expects('loadCaseById')
        .withArgs(userId, 'case123', { userToken, serviceToken })
        .resolves(mockCcdCase);

      const mapStub = sandbox.stub(updateAppealService, 'mapCcdCaseToAppeal').returns(mockAppeal);

      const result = await updateAppealService.loadAppealByCaseId('case123', req as Request);

      expect(req.session.ccdCaseId).to.equal('case123');
      expect(req.session.appeal).to.equal(mockAppeal);
      expect(req.session.isNonLegalRep).to.equal(false);
      expect(result).to.equal(mockAppeal);
      expect(mapStub).to.have.been.calledWith(mockCcdCase);
    });

    it('should fetch case by id and populate session for NLR', async () => {
      const mockCcdCase = {
        id: 'case123',
        state: 'appealStarted',
        case_data: { nlrDetails: { idamId: userId } } as CaseData
      } as CcdCaseDetails;
      const mockAppeal = { ccdCaseId: 'case123' } as Appeal;

      ccdServiceMock.expects('loadCaseById')
        .withArgs(userId, 'case123', { userToken, serviceToken })
        .resolves(mockCcdCase);

      const mapStub = sandbox.stub(updateAppealService, 'mapCcdCaseToAppeal').returns(mockAppeal);

      const result = await updateAppealService.loadAppealByCaseId('case123', req as Request);

      expect(req.session.ccdCaseId).to.equal('case123');
      expect(req.session.appeal).to.equal(mockAppeal);
      expect(req.session.isNonLegalRep).to.equal(true);
      expect(result).to.equal(mockAppeal);
      expect(mapStub).to.have.been.calledWith(mockCcdCase);
    });
  });

  describe('loadAppealsList', () => {
    it('should populate casesList in session when cases exist', async () => {
      ccdServiceMock.expects('loadCasesListForUser')
        .withArgs(userId, { userToken, serviceToken })
        .resolves({
          total: 2,
          cases: [
            {
              id: 'case1',
              state: 'appealStarted',
              case_data: {
                appealReferenceNumber: 'PA/0001/2022',
                appellantGivenNames: 'John',
                appellantFamilyName: 'Smith',
                nlrDetails: {
                  idamId: userId
                }
              }
            },
            {
              id: 'case2',
              state: 'appealSubmitted',
              case_data: {
                appealReferenceNumber: 'PA/0002/2022',
                appellantGivenNames: 'Jane',
                appellantFamilyName: 'Doe'
              }
            }
          ]
        });

      await updateAppealService.loadAppealsList(req as Request);

      expect(req.session.casesList).to.have.lengthOf(2);
      expect(req.session.casesList[0]).to.deep.equal({
        id: 'case1',
        appealReferenceNumber: 'PA/0001/2022',
        state: 'appealStarted',
        appellantGivenNames: 'John',
        appellantFamilyName: 'Smith',
        stateName: 'Appeal started',
        isNonLegalRep: true
      });
      expect(req.session.casesList[1]).to.deep.equal({
        id: 'case2',
        appealReferenceNumber: 'PA/0002/2022',
        state: 'appealSubmitted',
        appellantGivenNames: 'Jane',
        appellantFamilyName: 'Doe',
        stateName: 'Appeal submitted',
        isNonLegalRep: false
      });
    });

    for (const state of Object.values(States)) {
      it(`should populate case state ${state.id} in case list correctly`, async () => {
        ccdServiceMock.expects('loadCasesListForUser')
          .withArgs(userId, { userToken, serviceToken })
          .resolves({
            total: 1,
            cases: [
              {
                id: 'case1',
                state: state.id,
                case_data: {
                  appealReferenceNumber: 'PA/0001/2022',
                  appellantGivenNames: 'John',
                  appellantFamilyName: 'Smith'
                }
              }
            ]
          });

        await updateAppealService.loadAppealsList(req as Request);

        expect(req.session.casesList).to.have.lengthOf(1);
        expect(req.session.casesList[0]).to.deep.equal({
          id: 'case1',
          appealReferenceNumber: 'PA/0001/2022',
          state: state.id,
          isNonLegalRep: false,
          appellantGivenNames: 'John',
          appellantFamilyName: 'Smith',
          stateName: state.name
        });
      });
    }

    it('should set empty casesList when no cases exist', async () => {
      ccdServiceMock.expects('loadCasesListForUser')
        .withArgs(userId, { userToken, serviceToken })
        .resolves({
          total: 0,
          cases: []
        });

      await updateAppealService.loadAppealsList(req as Request);

      expect(req.session.casesList).to.deep.equal([]);
    });
  });

  describe('convert to ccd case', () => {
    let emptyApplication;
    let witness1: WitnessName;
    let witness2: WitnessName;
    beforeEach(() => {
      emptyApplication = {
        application: {
          homeOfficeRefNumber: null,
          appealType: null,
          contactDetails: {
            email: null,
            phone: null
          },
          outsideUkWhenApplicationMade: null,
          gwfReferenceNumber: null,
          dateClientLeaveUk: {
            year: null,
            month: null,
            day: null
          },
          dateLetterSent: {
            year: null,
            month: null,
            day: null
          },
          decisionLetterReceivedDate: {
            year: null,
            month: null,
            day: null
          },
          isAppealLate: false,
          lateAppeal: null,
          personalDetails: {
            givenNames: null,
            familyName: null,
            dob: {
              year: null,
              month: null,
              day: null
            },
            nationality: null
          }
        } as Partial<AppealApplication>,
        askForMoreTime: {
          reason: null
        },
        hearingRequirements: {} as Partial<HearingRequirements>,
        qmLegalRepresentativeQueries: {} as Partial<CcdQmQueryObj>
      } as Partial<Appeal>;

      witness1 = { witnessPartyId: '1', witnessGivenNames: 'witness', witnessFamilyName: '1' };
      witness2 = { witnessPartyId: '2', witnessGivenNames: 'witness', witnessFamilyName: '2' };
    });

    it('converts empty application', () => {
      const caseData = updateAppealService.convertToCcdCaseData(emptyApplication);

      expect(caseData).contains({
        journeyType: 'aip'
      });
    });

    it('converts home office reference number', () => {
      emptyApplication.application.homeOfficeRefNumber = 'ref';
      const caseData = updateAppealService.convertToCcdCaseData(emptyApplication);

      expect(caseData).contains({
        journeyType: 'aip',
        homeOfficeReferenceNumber: 'ref'
      });
    });

    describe('converts home office letter date', () => {
      it('full date', () => {
        emptyApplication.application.dateLetterSent = { year: '2019', month: '12', day: '11' };
        emptyApplication.application.isAppealLate = true;
        const caseData = updateAppealService.convertToCcdCaseData(emptyApplication);

        expect(caseData).contains({
          journeyType: 'aip',
          homeOfficeDecisionDate: '2019-12-11',
          submissionOutOfTime: 'Yes',
          applicationOutOfTimeDocument: null
        });
      });

      it('day and month leading 0', () => {
        emptyApplication.application.dateLetterSent = { year: '2019', month: '02', day: '01' };
        emptyApplication.application.isAppealLate = true;
        const caseData = updateAppealService.convertToCcdCaseData(emptyApplication);

        expect(caseData).contains({
          journeyType: 'aip',
          homeOfficeDecisionDate: '2019-02-01',
          submissionOutOfTime: 'Yes',
          applicationOutOfTimeDocument: null
        });
      });

      it('day and month no leading 0', () => {
        emptyApplication.application.dateLetterSent = { year: '2019', month: '2', day: '3' };
        emptyApplication.application.isAppealLate = true;
        const caseData = updateAppealService.convertToCcdCaseData(emptyApplication);
        expect(caseData).contains({
          journeyType: 'aip',
          homeOfficeDecisionDate: '2019-02-03',
          submissionOutOfTime: 'Yes',
          applicationOutOfTimeDocument: null
        });
      });
    });

    it('converts given names', () => {
      emptyApplication.application.personalDetails.givenNames = 'givenNames';
      const caseData = updateAppealService.convertToCcdCaseData(emptyApplication);

      expect(caseData).contains({
        journeyType: 'aip',
        appellantGivenNames: 'givenNames'
      });
    });

    it('converts family name', () => {
      emptyApplication.application.personalDetails.familyName = 'familyName';
      const caseData = updateAppealService.convertToCcdCaseData(emptyApplication);

      expect(caseData).contains({
        journeyType: 'aip',
        appellantFamilyName: 'familyName'
      });
    });

    describe('converts date of birth', () => {
      it('full date', () => {
        emptyApplication.application.personalDetails = {
          dob: { year: '2019', month: '12', day: '11' }
        };
        const caseData = updateAppealService.convertToCcdCaseData(emptyApplication);

        expect(caseData).contains({
          journeyType: 'aip',
          appellantDateOfBirth: '2019-12-11'
        });
      });

      it('day and month leading 0', () => {
        emptyApplication.application.personalDetails = {
          dob: { year: '2019', month: '02', day: '01' }
        };
        const caseData = updateAppealService.convertToCcdCaseData(emptyApplication);

        expect(caseData).contains({
          journeyType: 'aip',
          appellantDateOfBirth: '2019-02-01'
        });
      });

      it('day and month no leading 0', () => {
        emptyApplication.application.personalDetails = {
          dob: { year: '2019', month: '2', day: '3' }
        };
        const caseData = updateAppealService.convertToCcdCaseData(emptyApplication);

        expect(caseData).contains({
          journeyType: 'aip',
          appellantDateOfBirth: '2019-02-03'
        });
      });
    });
    it('converts appealType', () => {
      emptyApplication.application.appealType = 'appealType';
      const caseData = updateAppealService.convertToCcdCaseData(emptyApplication);

      expect(caseData).contains({
        journeyType: 'aip',
        appealType: 'appealType'
      });
    });
    describe('converts contact details', () => {
      it('converts contactDetails for both email and phone', () => {
        emptyApplication.application.contactDetails.wantsEmail = true;
        emptyApplication.application.contactDetails.email = 'abc@example.net';
        emptyApplication.application.contactDetails.wantsSms = true;
        emptyApplication.application.contactDetails.phone = '07123456789';
        const caseData = updateAppealService.convertToCcdCaseData(emptyApplication, true, true);

        expect(caseData).deep.equal(
          {
            appellantEmailAddress: 'abc@example.net',
            appellantPhoneNumber: '07123456789',
            appellantInUk: 'undefined',
            gwfReferenceNumber: null,
            isHearingLoopNeeded: null,
            isHearingRoomNeeded: null,
            isLateRemissionRequest: 'No',
            asylumSupportRefNumber: null,
            decisionHearingFeeOption: null,
            feeSupportPersisted: 'No',
            helpWithFeesOption: null,
            helpWithFeesRefNumber: null,
            asylumSupportDocument: null,
            section17Document: null,
            section20Document: null,
            homeOfficeWaiverDocument: null,
            remissionEcEvidenceDocuments: null,
            legalAidAccountNumber: null,
            exceptionalCircumstances: null,
            localAuthorityLetters: null,
            paAppealTypeAipPaymentOption: null,
            feeRemissionType: null,
            asylumSupportReference: null,
            helpWithFeesReferenceNumber: null,
            pcqId: null,
            refundConfirmationApplied: 'No',
            refundRequested: 'No',
            remissionDecision: null,
            remissionOption: null,
            rpDcAppealHearingOption: null,
            lateAsylumSupportRefNumber: null,
            lateHelpWithFeesOption: null,
            lateHelpWithFeesRefNumber: null,
            lateLocalAuthorityLetters: null,
            lateRemissionOption: null,
            journeyType: 'aip',
            subscriptions: [
              {
                value: {
                  subscriber: 'appellant',
                  wantsEmail: 'Yes',
                  email: 'abc@example.net',
                  wantsSms: 'Yes',
                  mobileNumber: '07123456789'
                }
              }
            ]
          }
        );
      });

      it('converts contactDetails only email', () => {
        emptyApplication.application.contactDetails.wantsEmail = true;
        emptyApplication.application.contactDetails.email = 'abc@example.net';
        const caseData = updateAppealService.convertToCcdCaseData(emptyApplication, true, true);

        expect(caseData).deep.equal(
          {
            journeyType: 'aip',
            appellantInUk: 'undefined',
            gwfReferenceNumber: null,
            isHearingLoopNeeded: null,
            isHearingRoomNeeded: null,
            isLateRemissionRequest: 'No',
            feeRemissionType: null,
            asylumSupportDocument: null,
            section17Document: null,
            section20Document: null,
            homeOfficeWaiverDocument: null,
            remissionEcEvidenceDocuments: null,
            legalAidAccountNumber: null,
            exceptionalCircumstances: null,
            asylumSupportReference: null,
            helpWithFeesReferenceNumber: null,
            asylumSupportRefNumber: null,
            decisionHearingFeeOption: null,
            feeSupportPersisted: 'No',
            helpWithFeesOption: null,
            helpWithFeesRefNumber: null,
            localAuthorityLetters: null,
            paAppealTypeAipPaymentOption: null,
            pcqId: null,
            refundConfirmationApplied: 'No',
            refundRequested: 'No',
            remissionDecision: null,
            remissionOption: null,
            rpDcAppealHearingOption: null,
            lateAsylumSupportRefNumber: null,
            lateHelpWithFeesOption: null,
            lateHelpWithFeesRefNumber: null,
            lateLocalAuthorityLetters: null,
            lateRemissionOption: null,
            appellantEmailAddress: 'abc@example.net',
            subscriptions: [
              {
                value: {
                  subscriber: 'appellant',
                  wantsEmail: 'Yes',
                  email: 'abc@example.net',
                  wantsSms: 'No',
                  mobileNumber: null
                }
              }
            ]
          }
        );
      });

      it('converts contactDetails only phone', () => {
        emptyApplication.application.contactDetails.wantsSms = true;
        emptyApplication.application.contactDetails.phone = '07123456789';
        const caseData = updateAppealService.convertToCcdCaseData(emptyApplication, true, true);

        expect(caseData).deep.equal(
          {
            journeyType: 'aip',
            appellantInUk: 'undefined',
            appellantPhoneNumber: '07123456789',
            gwfReferenceNumber: null,
            isHearingLoopNeeded: null,
            isHearingRoomNeeded: null,
            feeRemissionType: null,
            asylumSupportReference: null,
            helpWithFeesReferenceNumber: null,
            asylumSupportDocument: null,
            section17Document: null,
            section20Document: null,
            homeOfficeWaiverDocument: null,
            remissionEcEvidenceDocuments: null,
            legalAidAccountNumber: null,
            exceptionalCircumstances: null,
            isLateRemissionRequest: 'No',
            asylumSupportRefNumber: null,
            decisionHearingFeeOption: null,
            feeSupportPersisted: 'No',
            helpWithFeesOption: null,
            helpWithFeesRefNumber: null,
            localAuthorityLetters: null,
            paAppealTypeAipPaymentOption: null,
            pcqId: null,
            refundConfirmationApplied: 'No',
            refundRequested: 'No',
            remissionDecision: null,
            remissionOption: null,
            rpDcAppealHearingOption: null,
            lateAsylumSupportRefNumber: null,
            lateHelpWithFeesOption: null,
            lateHelpWithFeesRefNumber: null,
            lateLocalAuthorityLetters: null,
            lateRemissionOption: null,
            subscriptions: [
              {
                value: {
                  subscriber: 'appellant',
                  wantsEmail: 'No',
                  email: null,
                  wantsSms: 'Yes',
                  mobileNumber: '07123456789'
                }
              }
            ]
          }
        );
      });
    });

    it('converts empty application', () => {
      emptyApplication.draftClarifyingQuestionsAnswers = [
        {
          id: '947398d5-bd81-4e7f-b3ed-1be73be5ba56',
          value: {
            dateSent: '2020-04-23',
            dueDate: '2020-05-07',
            question: 'Give us some more information about:\n- What are their ages?\n  - What are their names?',
            directionId: 'directionId'
          }
        },
        {
          value: {
            dateSent: '2020-04-23',
            dueDate: '2020-05-07',
            question: 'Do you want to tell us anything else about your case?',
            directionId: 'directionId'
          }
        }
      ];

      const caseData = updateAppealService.convertToCcdCaseData(emptyApplication);

      expect(caseData).to.deep.eq(
        {
          'journeyType': 'aip',
          'appellantInUk': 'undefined',
          'gwfReferenceNumber': null,
          'remissionOption': null,
          'asylumSupportRefNumber': null,
          'helpWithFeesOption': null,
          'helpWithFeesRefNumber': null,
          'feeRemissionType': null,
          'asylumSupportReference': null,
          asylumSupportDocument: null,
          section17Document: null,
          section20Document: null,
          homeOfficeWaiverDocument: null,
          remissionEcEvidenceDocuments: null,
          legalAidAccountNumber: null,
          exceptionalCircumstances: null,
          'helpWithFeesReferenceNumber': null,
          'localAuthorityLetters': null,
          'feeSupportPersisted': 'No',
          'isHearingRoomNeeded': null,
          'isHearingLoopNeeded': null,
          'draftClarifyingQuestionsAnswers': [
            {
              'id': '947398d5-bd81-4e7f-b3ed-1be73be5ba56',
              'value': {
                'dateSent': '2020-04-23',
                'dueDate': '2020-05-07',
                'question': 'Give us some more information about:\n- What are their ages?\n  - What are their names?',
                'directionId': 'directionId'
              }
            },
            {
              'value': {
                'dateSent': '2020-04-23',
                'dueDate': '2020-05-07',
                'question': 'Do you want to tell us anything else about your case?',
                'directionId': 'directionId'
              }
            }
          ]
        }
      );
    });

    it('mapToCCDCaseSponsorAddress', () => {
      emptyApplication.application.contactDetails.wantsEmail = true;
      emptyApplication.application.contactDetails.email = 'abc@example.net';
      emptyApplication.application.sponsorAddress = {
        line1: '60 GREAT PORTLAND STREET',
        line2: '',
        city: 'LONDON',
        county: 'Greater London',
        postcode: 'W1W 7RT'
      };
      const caseData = updateAppealService.convertToCcdCaseData(emptyApplication, true, true);

      expect(caseData).to.deep.eq(
        {
          'journeyType': 'aip',
          'appellantInUk': 'undefined',
          'gwfReferenceNumber': null,
          'remissionOption': null,
          'asylumSupportRefNumber': null,
          'helpWithFeesOption': null,
          'helpWithFeesRefNumber': null,
          'localAuthorityLetters': null,
          'feeRemissionType': null,
          'asylumSupportReference': null,
          'helpWithFeesReferenceNumber': null,
          asylumSupportDocument: null,
          section17Document: null,
          section20Document: null,
          homeOfficeWaiverDocument: null,
          remissionEcEvidenceDocuments: null,
          legalAidAccountNumber: null,
          exceptionalCircumstances: null,
          'feeSupportPersisted': 'No',
          'refundRequested': 'No',
          'isLateRemissionRequest': 'No',
          'remissionDecision': null,
          'lateRemissionOption': null,
          'lateAsylumSupportRefNumber': null,
          'lateHelpWithFeesOption': null,
          'lateHelpWithFeesRefNumber': null,
          'lateLocalAuthorityLetters': null,
          'refundConfirmationApplied': 'No',
          'appellantEmailAddress': 'abc@example.net',
          'subscriptions': [
            {
              'value': {
                'subscriber': 'appellant',
                'wantsEmail': 'Yes',
                'email': 'abc@example.net',
                'wantsSms': 'No',
                'mobileNumber': null
              }
            }
          ],
          'sponsorAddress': {
            'AddressLine1': '60 GREAT PORTLAND STREET',
            'AddressLine2': '',
            'PostTown': 'LONDON',
            'County': 'Greater London',
            'PostCode': 'W1W 7RT',
            'Country': 'United Kingdom'
          },
          'isHearingRoomNeeded': null,
          'isHearingLoopNeeded': null,
          'rpDcAppealHearingOption': null,
          'decisionHearingFeeOption': null,
          'paAppealTypeAipPaymentOption': null,
          'pcqId': null
        }
      );
    });

    it('converts time extension when no previous time extensions or current time extensions', () => {
      emptyApplication.askForMoreTime = {};

      const caseData = updateAppealService.convertToCcdCaseData(emptyApplication, true);

      expect(caseData).contains(
        {
          journeyType: 'aip'
        }
      );
    });

    it('converts time extension and previous timeExtensions', () => {
      emptyApplication.askForMoreTime.requestDate = '2020-01-02';
      emptyApplication.askForMoreTime.reason = 'more time reason';
      emptyApplication.askForMoreTime.status = 'inProgress';
      emptyApplication.askForMoreTime.state = 'awaitingReasonsForAppeal';
      emptyApplication.askForMoreTime.reviewTimeExtensionRequired = 'Yes';
      emptyApplication.askForMoreTime.evidence = [
        {
          id: 'id',
          fileId: 'fileId',
          name: 'name'
        }
      ];

      emptyApplication.timeExtensions = [{
        evidence: [],
        decision: 'granted',
        decisionReason: 'Request has been granted',
        reason: 'ask for more time reason',
        status: 'granted',
        state: 'awaitingReasonsForAppeal',
        requestDate: '2020-04-21'
      }];

      emptyApplication.documentMap = [{ id: 'fileId', url: 'someurl' }] as DocumentMap[];

      const caseData = updateAppealService.convertToCcdCaseData(emptyApplication, true, true);

      expect(caseData).to.deep.eq(
        {
          'journeyType': 'aip',
          'appellantInUk': 'undefined',
          'gwfReferenceNumber': null,
          'isHearingLoopNeeded': null,
          'isHearingRoomNeeded': null,
          'isLateRemissionRequest': 'No',
          asylumSupportDocument: null,
          section17Document: null,
          section20Document: null,
          homeOfficeWaiverDocument: null,
          remissionEcEvidenceDocuments: null,
          legalAidAccountNumber: null,
          exceptionalCircumstances: null,
          'asylumSupportRefNumber': null,
          'decisionHearingFeeOption': null,
          'feeSupportPersisted': 'No',
          'helpWithFeesOption': null,
          'helpWithFeesRefNumber': null,
          'localAuthorityLetters': null,
          'feeRemissionType': null,
          'asylumSupportReference': null,
          'helpWithFeesReferenceNumber': null,
          'paAppealTypeAipPaymentOption': null,
          'pcqId': null,
          'refundConfirmationApplied': 'No',
          'refundRequested': 'No',
          'remissionDecision': null,
          'remissionOption': null,
          'lateAsylumSupportRefNumber': null,
          'lateHelpWithFeesOption': null,
          'lateHelpWithFeesRefNumber': null,
          'lateLocalAuthorityLetters': null,
          'lateRemissionOption': null,
          'reviewTimeExtensionRequired': 'Yes',
          'rpDcAppealHearingOption': null,
          'submitTimeExtensionReason': 'more time reason',
          'submitTimeExtensionEvidence': [
            {
              'value': {
                'document_binary_url': 'someurl/binary',
                'document_filename': 'name',
                'document_url': 'someurl'

              }
            }
          ]
        }
      );
    });

    it('converts time extension to makeAnApplicationEvidence', () => {
      emptyApplication.documentMap = [{ id: 'fileId', url: 'someurl' }] as DocumentMap[];
      emptyApplication.makeAnApplicationEvidence = [
        {
          id: 'id',
          fileId: 'fileId',
          name: 'name'
        }
      ];

      const caseData = updateAppealService.convertToCcdCaseData(emptyApplication, true, true);
      expect(caseData).to.deep.eq({
        'journeyType': 'aip',
        'appellantInUk': 'undefined',
        'gwfReferenceNumber': null,
        'isHearingLoopNeeded': null,
        'isHearingRoomNeeded': null,
        'asylumSupportRefNumber': null,
        'decisionHearingFeeOption': null,
        'feeSupportPersisted': 'No',
        'helpWithFeesOption': null,
        asylumSupportDocument: null,
        section17Document: null,
        section20Document: null,
        homeOfficeWaiverDocument: null,
        remissionEcEvidenceDocuments: null,
        legalAidAccountNumber: null,
        exceptionalCircumstances: null,
        'helpWithFeesRefNumber': null,
        'paAppealTypeAipPaymentOption': null,
        'pcqId': null,
        'isLateRemissionRequest': 'No',
        'localAuthorityLetters': null,
        'feeRemissionType': null,
        'asylumSupportReference': null,
        'helpWithFeesReferenceNumber': null,
        'refundRequested': 'No',
        'remissionDecision': null,
        'remissionOption': null,
        'rpDcAppealHearingOption': null,
        'lateAsylumSupportRefNumber': null,
        'lateHelpWithFeesOption': null,
        'lateHelpWithFeesRefNumber': null,
        'lateLocalAuthorityLetters': null,
        'lateRemissionOption': null,
        'makeAnApplicationEvidence': [
          {
            'id': 'id',
            'value': {
              'document_binary_url': 'someurl/binary',
              'document_filename': 'name',
              'document_url': 'someurl'
            }
          }
        ],
        'refundConfirmationApplied': 'No'
      });
    });

    it('converts uploadTheNoticeOfDecisionDocs', () => {
      emptyApplication.documentMap = [{ id: 'fileId', url: 'someurl' }] as DocumentMap[];
      emptyApplication.application.homeOfficeLetter = [
        {
          'id': 'id',
          'fileId': 'fileId',
          'name': 'name',
          'description': 'description',
          'dateUploaded': '2021-06-01'
        }
      ];

      const caseData = updateAppealService.convertToCcdCaseData(emptyApplication, true, true);
      expect(caseData).to.deep.eq({
        'journeyType': 'aip',
        'appellantInUk': 'undefined',
        'gwfReferenceNumber': null,
        'isHearingLoopNeeded': null,
        'isHearingRoomNeeded': null,
        'isLateRemissionRequest': 'No',
        'asylumSupportRefNumber': null,
        'decisionHearingFeeOption': null,
        'feeSupportPersisted': 'No',
        'helpWithFeesOption': null,
        asylumSupportDocument: null,
        section17Document: null,
        section20Document: null,
        homeOfficeWaiverDocument: null,
        remissionEcEvidenceDocuments: null,
        legalAidAccountNumber: null,
        exceptionalCircumstances: null,
        'helpWithFeesRefNumber': null,
        'localAuthorityLetters': null,
        'feeRemissionType': null,
        'asylumSupportReference': null,
        'helpWithFeesReferenceNumber': null,
        'paAppealTypeAipPaymentOption': null,
        'pcqId': null,
        'refundConfirmationApplied': 'No',
        'refundRequested': 'No',
        'remissionDecision': null,
        'remissionOption': null,
        'rpDcAppealHearingOption': null,
        'lateAsylumSupportRefNumber': null,
        'lateHelpWithFeesOption': null,
        'lateHelpWithFeesRefNumber': null,
        'lateLocalAuthorityLetters': null,
        'lateRemissionOption': null,
        'uploadTheNoticeOfDecisionDocs': [
          {
            'id': 'fileId',
            'value': {
              'dateUploaded': '2021-06-01',
              'description': 'description',
              'document': {
                'document_binary_url': 'someurl/binary',
                'document_filename': 'name',
                'document_url': 'someurl'
              },
              'tag': 'additionalEvidence'
            }
          }
        ]
      });
    });

    it('convert the witnessNames to witnessDetails', () => {

      emptyApplication.hearingRequirements.witnessNames = [witness1, witness2];
      const caseData = updateAppealService.convertToCcdCaseData(emptyApplication);

      expect(caseData.witnessDetails).to.be.length(emptyApplication.hearingRequirements.witnessNames.length);
    });

    it('convert the appellant interpreter information', () => {

      emptyApplication.hearingRequirements.isInterpreterServicesNeeded = true;
      emptyApplication.hearingRequirements.appellantInterpreterLanguageCategory = ['spokenLanguageInterpreter', 'signLanguageInterpreter'];
      emptyApplication.hearingRequirements.appellantInterpreterSpokenLanguage = {
        languageRefData: {
          value: {
            label: 'Maghreb',
            code: 'ara-mag'
          }
        }
      };
      emptyApplication.hearingRequirements.appellantInterpreterSignLanguage = {
        languageManualEntry: ['Yes'],
        languageManualEntryDescription: 'input sign language manually'
      };
      const caseData = updateAppealService.convertToCcdCaseData(emptyApplication);

      expect(caseData.isInterpreterServicesNeeded).to.equal('Yes');
      expect(caseData.appellantInterpreterLanguageCategory).to.deep.eq(emptyApplication.hearingRequirements.appellantInterpreterLanguageCategory);
      expect(caseData.appellantInterpreterSpokenLanguage).to.deep.eq(emptyApplication.hearingRequirements.appellantInterpreterSpokenLanguage);
      expect(caseData.appellantInterpreterSignLanguage).to.deep.eq(emptyApplication.hearingRequirements.appellantInterpreterSignLanguage);
    });

    it('convert the witness interpreter information', () => {

      emptyApplication.hearingRequirements.isInterpreterServicesNeeded = true;
      emptyApplication.hearingRequirements.isAnyWitnessInterpreterRequired = true;
      emptyApplication.hearingRequirements.witnessNames = [witness1, witness2];
      emptyApplication.hearingRequirements.witnessListElement2 = {
        'value': [{ 'code': 'witness 2', 'label': 'witness 2' }],
        'list_items': [{ 'code': 'witness 2', 'label': 'witness 2' }]
      };
      emptyApplication.hearingRequirements.witness2InterpreterLanguageCategory = ['spokenLanguageInterpreter', 'signLanguageInterpreter'];
      emptyApplication.hearingRequirements.witness2InterpreterSpokenLanguage = {
        languageRefData: {
          value: {
            label: 'Maghreb',
            code: 'ara-mag'
          }
        }
      };
      emptyApplication.hearingRequirements.witness2InterpreterSignLanguage = {
        languageManualEntry: ['Yes'],
        languageManualEntryDescription: 'input sign language manually'
      };
      const caseData = updateAppealService.convertToCcdCaseData(emptyApplication);

      expect(caseData.isInterpreterServicesNeeded).to.equal('Yes');
      expect(caseData.isAnyWitnessInterpreterRequired).to.equal('Yes');
      expect(caseData.witness1.witnessPartyId).to.deep.eq(emptyApplication.hearingRequirements.witnessNames[0].witnessPartyId);
      expect(caseData.witness2.witnessPartyId).to.deep.eq(emptyApplication.hearingRequirements.witnessNames[1].witnessPartyId);
      expect(caseData.witnessListElement2).to.deep.eq(emptyApplication.hearingRequirements.witnessListElement2);
      expect(caseData.witness2InterpreterSpokenLanguage).to.deep.eq(emptyApplication.hearingRequirements.witness2InterpreterSpokenLanguage);
      expect(caseData.witness2InterpreterSignLanguage).to.deep.eq(emptyApplication.hearingRequirements.witness2InterpreterSignLanguage);
    });

    it('converts the remission details', () => {
      emptyApplication.application.legalAidAccountNumber = 'someLegalAidAccountNumber';
      emptyApplication.application.exceptionalCircumstances = 'someExceptionalCircumstances';
      emptyApplication.application.remissionEcEvidenceDocuments = [
        { fileId: '5', name: 'someRemissionEcEvidenceDocument1.pdf' },
        { fileId: '6', name: 'someRemissionEcEvidenceDocument2.pdf' }
      ];
      emptyApplication.application.section17Document = { fileId: '1', name: 'someSection17Doc.pdf' };
      emptyApplication.application.section20Document = { fileId: '2', name: 'someSection20Doc.pdf' };
      emptyApplication.application.asylumSupportDocument = { fileId: '3', name: 'someAsylumSupportDoc.pdf' };
      emptyApplication.application.homeOfficeWaiverDocument = { fileId: '4', name: 'someHomeOfficeWaiverDoc.pdf' };
      emptyApplication.documentMap = [
        { id: '1', url: 'http://example.com/section17Document' },
        { id: '2', url: 'http://example.com/section20Document' },
        { id: '3', url: 'http://example.com/asylumSupportDocument' },
        { id: '4', url: 'http://example.com/homeOfficeWaiverDocument' },
        { id: '5', url: 'http://example.com/ecDoc1' },
        { id: '6', url: 'http://example.com/ecDoc2' }
      ];
      emptyApplication.application.isAppealLate = true;
      const caseData = updateAppealService.convertToCcdCaseData(emptyApplication);

      expect(caseData.section17Document).to.deep.eq({
        document_filename: 'someSection17Doc.pdf',
        document_url: 'http://example.com/section17Document',
        document_binary_url: 'http://example.com/section17Document/binary'
      });
      expect(caseData.section20Document).to.deep.eq({
        document_url: 'http://example.com/section20Document',
        document_filename: 'someSection20Doc.pdf',
        document_binary_url: 'http://example.com/section20Document/binary'
      });
      expect(caseData.homeOfficeWaiverDocument).to.deep.eq({
        document_url: 'http://example.com/homeOfficeWaiverDocument',
        document_filename: 'someHomeOfficeWaiverDoc.pdf',
        document_binary_url: 'http://example.com/homeOfficeWaiverDocument/binary'
      });
      expect(caseData.asylumSupportDocument).to.deep.eq({
        document_url: 'http://example.com/asylumSupportDocument',
        document_filename: 'someAsylumSupportDoc.pdf',
        document_binary_url: 'http://example.com/asylumSupportDocument/binary'
      });
      expect(caseData.remissionEcEvidenceDocuments).to.be.length(2);
      expect(caseData.remissionEcEvidenceDocuments).to.deep.eq([
        {
          id: '5',
          value: {
            document_url: 'http://example.com/ecDoc1',
            document_filename: 'someRemissionEcEvidenceDocument1.pdf',
            document_binary_url: 'http://example.com/ecDoc1/binary'
          }
        },
        {
          id: '6',
          value: {
            document_url: 'http://example.com/ecDoc2',
            document_filename: 'someRemissionEcEvidenceDocument2.pdf',
            document_binary_url: 'http://example.com/ecDoc2/binary'
          }
        }
      ]);
      expect(caseData).contains({
        legalAidAccountNumber: 'someLegalAidAccountNumber',
        exceptionalCircumstances: 'someExceptionalCircumstances'
      });
    });

    it('converts qmLegalRepresentativeQueries', () => {
      emptyApplication.qmLegalRepresentativeQueries = {
        roleOnCase: 'someRole',
        caseMessages: [
          {
            id: '1',
            body: 'Test message',
            name: 'John Smith',
            subject: 'Test subject',
            createdBy: 'John Smith',
            createdOn: '2026-01-01',
            messageType: 'question',
            isHearingRelated: 'Yes',
            isHmctsStaff: 'Yes',
            attachments: [{
              fileId: 'fileId',
              name: 'name'
            }]
          }
        ]
      };
      emptyApplication.documentMap = [{ id: 'fileId', url: 'someurl' }] as DocumentMap[];

      const caseData = updateAppealService.convertToCcdCaseData(emptyApplication);

      expect(caseData.qmLegalRepresentativeQueries).deep.equal({
        roleOnCase: 'someRole',
        caseMessages: [
          {
            value: {
              id: '1',
              body: 'Test message',
              name: 'John Smith',
              subject: 'Test subject',
              createdBy: 'John Smith',
              createdOn: '2026-01-01',
              messageType: 'question',
              hearingDate: undefined,
              isClosed: undefined,
              isHmctsStaff: 'Yes',
              parentId: undefined,
              isHearingRelated: 'Yes',
              attachments: [{
                'value': {
                  'document_binary_url': 'someurl/binary',
                  'document_filename': 'name',
                  'document_url': 'someurl'
                }
              }]
            }
          }
        ]
      });
    });

    it('converts qmLegalRepresentativeQueries with attachments', () => {
      emptyApplication.qmLegalRepresentativeQueries = {
        roleOnCase: 'someRole',
        caseMessages: [
          {
            id: '1',
            body: 'Test message',
            name: 'John Smith',
            subject: 'Test subject',
            createdBy: 'John Smith',
            createdOn: '2026-01-01',
            messageType: 'question',
            isHearingRelated: 'Yes',
            hearingDate: '2027-01-01',
            isClosed: 'Yes',
            isHmctsStaff: 'No',
            parentId: 'some-id',
            attachments: [{
              fileId: 'fileId',
              name: 'name'
            }]
          }
        ]
      };
      emptyApplication.documentMap = [{ id: 'fileId', url: 'someurl' }] as DocumentMap[];

      const caseData = updateAppealService.convertToCcdCaseData(emptyApplication);

      expect(caseData.qmLegalRepresentativeQueries).deep.equal({
        roleOnCase: 'someRole',
        caseMessages: [
          {
            value: {
              id: '1',
              body: 'Test message',
              name: 'John Smith',
              subject: 'Test subject',
              createdBy: 'John Smith',
              createdOn: '2026-01-01',
              messageType: 'question',
              isHearingRelated: 'Yes',
              hearingDate: '2027-01-01',
              isClosed: 'Yes',
              isHmctsStaff: 'No',
              parentId: 'some-id',
              attachments: [{
                'value': {
                  'document_binary_url': 'someurl/binary',
                  'document_filename': 'name',
                  'document_url': 'someurl'
                }
              }]
            }
          }
        ]
      });
    });

    it('converts qmLegalRepresentativeQueries without attachments', () => {
      emptyApplication.qmLegalRepresentativeQueries = {
        roleOnCase: 'someRole',
        caseMessages: [
          {
            id: '1',
            body: 'Test message',
            name: 'John Smith',
            subject: 'Test subject',
            createdBy: 'John Smith',
            createdOn: '2026-01-01',
            messageType: 'question',
            isHmctsStaff: 'Yes',
            isHearingRelated: 'Yes',
            hearingDate: '2027-01-01',
            isClosed: 'Yes',
            parentId: 'some-id'
          }
        ]
      };
      emptyApplication.documentMap = [{ id: 'fileId', url: 'someurl' }] as DocumentMap[];

      const caseData = updateAppealService.convertToCcdCaseData(emptyApplication);

      expect(caseData.qmLegalRepresentativeQueries).deep.equal({
        roleOnCase: 'someRole',
        caseMessages: [
          {
            value: {
              id: '1',
              body: 'Test message',
              name: 'John Smith',
              subject: 'Test subject',
              createdBy: 'John Smith',
              createdOn: '2026-01-01',
              messageType: 'question',
              isHmctsStaff: 'Yes',
              isHearingRelated: 'Yes',
              hearingDate: '2027-01-01',
              isClosed: 'Yes',
              parentId: 'some-id',
              attachments: []
            }
          }
        ]
      });
    });
  });

  describe('mapCcdCaseToAppeal', () => {
    describe('legalRepresentativeDocuments @legal', () => {
      const caseData: Partial<CaseData> = {
        'tribunalDocuments': [
          {
            'id': '1',
            'value': {
              'tag': 'endAppeal',
              'document': {
                'document_url': 'http://dm-store:8080/documents/59c0a265-1fd8-4698-9b75-d7438870d6e6',
                'document_filename': 'PA 50002 2021-perez-NoticeOfEndedAppeal.PDF',
                'document_binary_url': 'http://dm-store:8080/documents/59c0a265-1fd8-4698-9b75-d7438870d6e6/binary'
              },
              'suppliedBy': '',
              'description': '',
              'dateUploaded': '2021-06-01'
            }
          }
        ],
        'legalRepresentativeDocuments': [
          {
            'id': '1',
            'value': {
              'tag': 'appealSubmission',
              'document': {
                'document_url': 'http://dm-store:8080/documents/d8b3ef28-f67f-4859-86e2-1d34dde208bb',
                'document_filename': 'PA 50002 2021-perez-appeal-form.PDF',
                'document_binary_url': 'http://dm-store:8080/documents/d8b3ef28-f67f-4859-86e2-1d34dde208bb/binary'
              },
              'suppliedBy': '',
              'description': '',
              'dateUploaded': '2021-05-26'
            }
          }
        ]
      };

      const appeal: Partial<CcdCaseDetails> = {
        case_data: caseData as CaseData
      };
      it('should map docs to appeal evidences', () => {
        const mappedAppeal = updateAppealService.mapCcdCaseToAppeal(appeal as CcdCaseDetails);

        expect(mappedAppeal.tribunalDocuments).to.be.length(1);
        expect(mappedAppeal.legalRepresentativeDocuments).to.be.length(1);
      });
    });

    describe('hearingDocuments @legal', () => {
      const caseData: Partial<CaseData> = {
        'hearingDocuments': [
          {
            'id': '1',
            'value': {
              'tag': 'endAppeal',
              'document': {
                'document_url': 'http://dm-store:8080/documents/59c0a265-1fd8-4698-9b75-d7438870d6e6',
                'document_filename': 'PA 50001 2022-User-hearing-bundle.PDF',
                'document_binary_url': 'http://dm-store:8080/documents/59c0a265-1fd8-4698-9b75-d7438870d6e6/binary'
              },
              'suppliedBy': '',
              'description': '',
              'dateUploaded': '2021-06-01'
            }
          }
        ]
      };

      const appeal: Partial<CcdCaseDetails> = {
        case_data: caseData as CaseData
      };
      it('should map docs to hearing documents', () => {
        const mappedAppeal = updateAppealService.mapCcdCaseToAppeal(appeal as CcdCaseDetails);

        expect(mappedAppeal.hearingDocuments).to.be.length(1);
      });
    });

    describe('additionalEvidenceDocuments', () => {
      const caseData: Partial<CaseData> = {
        'additionalEvidenceDocuments': [
          {
            'id': '1',
            'value': {
              'tag': 'endAppeal',
              'document': {
                'document_url': 'http://dm-store:8080/documents/59c0a265-1fd8-4698-9b75-d7438870d6e6',
                'document_filename': 'PA 50002 2021-perez-NoticeOfEndedAppeal.PDF',
                'document_binary_url': 'http://dm-store:8080/documents/59c0a265-1fd8-4698-9b75-d7438870d6e6/binary'
              },
              'suppliedBy': '',
              'description': '',
              'dateUploaded': '2021-06-01'
            }
          }
        ]
      };

      const appeal: Partial<CcdCaseDetails> = {
        case_data: caseData as CaseData
      };
      it('should map docs to hearing documents', () => {
        const mappedAppeal = updateAppealService.mapCcdCaseToAppeal(appeal as CcdCaseDetails);

        expect(mappedAppeal.additionalEvidenceDocuments).to.be.length(1);
      });
    });

    describe('addendumEvidenceDocuments', () => {
      const caseData: Partial<CaseData> = {
        'addendumEvidenceDocuments': [
          {
            'id': '1',
            'value': {
              'tag': 'endAppeal',
              'document': {
                'document_url': 'http://dm-store:8080/documents/59c0a265-1fd8-4698-9b75-d7438870d6e6',
                'document_filename': 'PA 50002 2021-perez-NoticeOfEndedAppeal.PDF',
                'document_binary_url': 'http://dm-store:8080/documents/59c0a265-1fd8-4698-9b75-d7438870d6e6/binary'
              },
              'suppliedBy': '',
              'description': '',
              'dateUploaded': '2021-06-01'
            }
          }
        ]
      };

      const appeal: Partial<CcdCaseDetails> = {
        case_data: caseData as CaseData
      };
      it('should map docs correctly to appeal', () => {
        const mappedAppeal = updateAppealService.mapCcdCaseToAppeal(appeal as CcdCaseDetails);

        expect(mappedAppeal.addendumEvidenceDocuments).to.be.length(1);
      });
    });

    describe('mapHearingOtherNeedsFromCCDCase should map multimediaEvidence correctly to appeal', () => {
      it('when taken case over from legalrep, not bringing own equipment', () => {
        const caseData: Partial<CaseData> = {
          'remoteVideoCall': 'No',
          'multimediaEvidence': 'Yes',
          'multimediaEvidenceDescription': 'description'
        };
        const appeal: Partial<CcdCaseDetails> = {
          case_data: caseData as CaseData
        };

        const mappedAppeal = updateAppealService.mapCcdCaseToAppeal(appeal as CcdCaseDetails);

        expect(mappedAppeal.hearingRequirements.otherNeeds.multimediaEvidence).to.equal(true);
        expect(mappedAppeal.hearingRequirements.otherNeeds.bringOwnMultimediaEquipment).to.equal(false);
        expect(mappedAppeal.hearingRequirements.otherNeeds.bringOwnMultimediaEquipmentReason).to.equal('description');
      });

      it('when taken case over from legalrep, bringing own equipment', () => {
        const caseData: Partial<CaseData> = {
          'remoteVideoCall': 'No',
          'multimediaEvidence': 'Yes'
        };
        const appeal: Partial<CcdCaseDetails> = {
          case_data: caseData as CaseData
        };

        const mappedAppeal = updateAppealService.mapCcdCaseToAppeal(appeal as CcdCaseDetails);

        expect(mappedAppeal.hearingRequirements.otherNeeds.multimediaEvidence).to.equal(true);
        expect(mappedAppeal.hearingRequirements.otherNeeds.bringOwnMultimediaEquipment).to.equal(true);
        expect(mappedAppeal.hearingRequirements.otherNeeds.bringOwnMultimediaEquipmentReason).to.be.undefined;
        expect(mappedAppeal.hearingRequirements.otherNeeds.bringOwnMultimediaEquipmentReason || 'none').to.equal('none');
      });
    });

    describe('ftpaR35AppellantDocument', () => {
      const caseData: Partial<CaseData> = {
        'ftpaR35AppellantDocument':
          {
            'document_url': 'http://dm-store:8080/documents/d8b3ef28-f67f-4859-86e2-1d34dde208bb',
            'document_filename': 'FTPA_R35_DOCUMENT.PDF',
            'document_binary_url': 'http://dm-store:8080/documents/d8b3ef28-f67f-4859-86e2-1d34dde208bb/binary'
          }
      };

      const appeal: Partial<CcdCaseDetails> = {
        case_data: caseData as CaseData
      };
      it('should map reheard rule 35 decision document', () => {
        const mappedAppeal = updateAppealService.mapCcdCaseToAppeal(appeal as CcdCaseDetails);

        expect(mappedAppeal.ftpaR35AppellantDocument.name).to.equal('FTPA_R35_DOCUMENT.PDF');
      });
    });

    describe('isWitnessesAttending, isAppellantAttendingTheHearing, isAppellantGivingOralEvidence, isEvidenceFromOutsideUkInCountry', () => {
      const testData = [
        {
          value: 'Yes',
          expectation: true
        },
        {
          value: 'No',
          expectation: false
        }
      ];

      testData.forEach(({ value, expectation }) => {
        it(`mapped value should be ${expectation}`, () => {
          const caseData: Partial<CaseData> = {
            'isWitnessesAttending': value as 'Yes' | 'No',
            'isAppellantAttendingTheHearing': value as 'Yes' | 'No',
            'isAppellantGivingOralEvidence': value as 'Yes' | 'No',
            'isEvidenceFromOutsideUkInCountry': value as 'Yes' | 'No'
          };

          const appeal: Partial<CcdCaseDetails> = {
            case_data: caseData as CaseData
          };
          const mappedAppeal = updateAppealService.mapCcdCaseToAppeal(appeal as CcdCaseDetails);
          expect(mappedAppeal.hearingRequirements.witnessesOnHearing).to.equal(expectation);
          expect(mappedAppeal.hearingRequirements.isAppellantAttendingTheHearing).to.equal(expectation);
          expect(mappedAppeal.hearingRequirements.isAppellantGivingOralEvidence).to.equal(expectation);
          expect(mappedAppeal.hearingRequirements.witnessesOutsideUK).to.equal(expectation);
        });
      });
    });

    describe('ftpaR35RespondentDocument', () => {
      const caseData: Partial<CaseData> = {
        'ftpaR35RespondentDocument':
          {
            'document_url': 'http://dm-store:8080/documents/d8b3ef28-f67f-4859-86e2-1d34dde208bb',
            'document_filename': 'FTPA_R35_DOCUMENT.PDF',
            'document_binary_url': 'http://dm-store:8080/documents/d8b3ef28-f67f-4859-86e2-1d34dde208bb/binary'
          }
      };

      const appeal: Partial<CcdCaseDetails> = {
        case_data: caseData as CaseData
      };
      it('should map reheard rule 35 decision document (respondent)', () => {
        const mappedAppeal = updateAppealService.mapCcdCaseToAppeal(appeal as CcdCaseDetails);

        expect(mappedAppeal.ftpaR35RespondentDocument.name).to.equal('FTPA_R35_DOCUMENT.PDF');
      });
    });

    describe('ftpaApplicationAppellantDocument', () => {
      const caseData: Partial<CaseData> = {
        'ftpaApplicationAppellantDocument':
          {
            'document_url': 'http://dm-store:8080/documents/d8b3ef28-f67f-4859-86e2-1d34dde208bb',
            'document_filename': 'FTPA_APPELLANT_DECISION_DOCUMENT.PDF',
            'document_binary_url': 'http://dm-store:8080/documents/d8b3ef28-f67f-4859-86e2-1d34dde208bb/binary'
          }
      };

      const appeal: Partial<CcdCaseDetails> = {
        case_data: caseData as CaseData
      };
      it('should map Decide FTPA decision document (appellant)', () => {
        const mappedAppeal = updateAppealService.mapCcdCaseToAppeal(appeal as CcdCaseDetails);

        expect(mappedAppeal.ftpaApplicationAppellantDocument.name).to.equal('FTPA_APPELLANT_DECISION_DOCUMENT.PDF');
      });
    });

    describe('rule32NoticeDocument', () => {
      const caseData: Partial<CaseData> = {
        'rule32NoticeDocument':
          {
            'document_url': 'http://dm-store:8080/documents/7bdf4dd6-0796-42d5-8a58-a6ae2e912e5d',
            'document_filename': 'rule32.pdf',
            'document_binary_url': 'http://dm-store:8080/documents/7bdf4dd6-0796-42d5-8a58-a6ae2e912e5d/binary'
          }
      };

      const appeal: Partial<CcdCaseDetails> = {
        case_data: caseData as CaseData
      };
      it('should map rule 32 notice document', () => {
        const mappedAppeal = updateAppealService.mapCcdCaseToAppeal(appeal as CcdCaseDetails);

        expect(mappedAppeal.rule32NoticeDocs.name).to.equal('rule32.pdf');
      });
    });

    describe('previousRemissionDetails', () => {
      const caseData: Partial<CaseData> = {
        previousRemissionDetails:
          [{
            id: '1',
            value: {
              feeAmount: '2000',
              amountRemitted: '1000',
              amountLeftToPay: '1000',
              feeRemissionType: 'type1',
              remissionDecision: 'decission1',
              asylumSupportReference: 'refNumber1',
              remissionDecisionReason: 'decission',
              helpWithFeesReferenceNumber: 'refNumber2',
              legalAidAccountNumber: 'someLegalAidAccountNumber',
              exceptionalCircumstances: 'someExceptionalCircumstances',
              section17Document: {
                document_url: 'http://dm-store:4506/documents/02f4b97c-0dfa-49b1-9262-a6cbd399a7c4',
                document_filename: 'someSection17Doc.pdf',
                document_binary_url: 'http://dm-store:4506/documents/02f4b97c-0dfa-49b1-9262-a6cbd399a7c4/binary'
              },
              section20Document: {
                document_url: 'http://dm-store:4506/documents/02f4b97c-0dfa-49b1-9262-a6cbd399a7c4',
                document_filename: 'someSection20Doc.pdf',
                document_binary_url: 'http://dm-store:4506/documents/02f4b97c-0dfa-49b1-9262-a6cbd399a7c4/binary'
              },
              homeOfficeWaiverDocument: {
                document_url: 'http://dm-store:4506/documents/02f4b97c-0dfa-49b1-9262-a6cbd399a7c4',
                document_filename: 'someHomeOfficeWaiverDoc.pdf',
                document_binary_url: 'http://dm-store:4506/documents/02f4b97c-0dfa-49b1-9262-a6cbd399a7c4/binary'
              },
              remissionEcEvidenceDocuments: [
                {
                  id: 'fa35dcae-ae4c-462d-9cce-6878326875h5',
                  value: {
                    document_url: 'http://dm-store:4506/documents/02f4b97c-0dfa-49b1-9262-a6cbd399a7c4',
                    document_filename: 'someRemissionEcEvidenceDocument1.pdf',
                    document_binary_url: 'http://dm-store:4506/documents/02f4b97c-0dfa-49b1-9262-a6cbd399a7c4/binary'
                  }
                }
              ],
              asylumSupportDocument: {
                document_url: 'http://dm-store:4506/documents/02f4b97c-0dfa-49b1-9262-a6cbd399a7c4',
                document_filename: 'someAsylumSupportDoc.pdf',
                document_binary_url: 'http://dm-store:4506/documents/02f4b97c-0dfa-49b1-9262-a6cbd399a7c4/binary'
              },
              helpWithFeesOption: 'helpOption',
              localAuthorityLetters: [
                {
                  id: 'fa35dcae-ae4c-462d-9cce-6878326875b0',
                  value: {
                    tag: 'additionalEvidence',
                    document: {
                      document_url: 'http://dm-store:4506/documents/02f4b97c-0dfa-49b1-9262-a6cbd399a7c4',
                      document_filename: '1135444116_9abd250e95f14a43b5c42d9f72547779-280823-1412-88.pdf',
                      document_binary_url: 'http://dm-store:4506/documents/02f4b97c-0dfa-49b1-9262-a6cbd399a7c4/binary'
                    },
                    dateUploaded: ''
                  }
                }
              ]
            } as RemissionDetailsData
          }] as RemissionDetailsCollection[]
      };

      const appeal: Partial<CcdCaseDetails> = {
        case_data: caseData as CaseData
      };
      it('should map previousRemissionDetails', () => {
        const mappedAppeal = updateAppealService.mapCcdCaseToAppeal(appeal as CcdCaseDetails);
        expect(mappedAppeal.application.previousRemissionDetails[0].id).to.equal('1');
        expect(mappedAppeal.application.previousRemissionDetails[0].feeAmount).to.equal('2000');
        expect(mappedAppeal.application.previousRemissionDetails[0].amountRemitted).to.equal('1000');
        expect(mappedAppeal.application.previousRemissionDetails[0].amountLeftToPay).to.equal('1000');
        expect(mappedAppeal.application.previousRemissionDetails[0].feeRemissionType).to.equal('type1');
        expect(mappedAppeal.application.previousRemissionDetails[0].remissionDecision).to.equal('decission1');
        expect(mappedAppeal.application.previousRemissionDetails[0].asylumSupportReference).to.equal('refNumber1');
        expect(mappedAppeal.application.previousRemissionDetails[0].remissionDecisionReason).to.equal('decission');
        expect(mappedAppeal.application.previousRemissionDetails[0].helpWithFeesReferenceNumber).to.equal('refNumber2');
        expect(mappedAppeal.application.previousRemissionDetails[0].helpWithFeesOption).to.equal('helpOption');
        expect(mappedAppeal.application.previousRemissionDetails[0].localAuthorityLetters[0].id).to.equal('fa35dcae-ae4c-462d-9cce-6878326875b0');
        expect(mappedAppeal.application.previousRemissionDetails[0].localAuthorityLetters[0].name).to.equal('1135444116_9abd250e95f14a43b5c42d9f72547779-280823-1412-88.pdf');
        expect(mappedAppeal.application.previousRemissionDetails[0].localAuthorityLetters[0].tag).to.equal('additionalEvidence');
        expect(mappedAppeal.application.previousRemissionDetails[0].legalAidAccountNumber).to.equal('someLegalAidAccountNumber');
        expect(mappedAppeal.application.previousRemissionDetails[0].exceptionalCircumstances).to.equal('someExceptionalCircumstances');
        expect(mappedAppeal.application.previousRemissionDetails[0].asylumSupportDocument.name).to.equal('someAsylumSupportDoc.pdf');
        expect(mappedAppeal.application.previousRemissionDetails[0].section20Document.name).to.equal('someSection20Doc.pdf');
        expect(mappedAppeal.application.previousRemissionDetails[0].section17Document.name).to.equal('someSection17Doc.pdf');
        expect(mappedAppeal.application.previousRemissionDetails[0].homeOfficeWaiverDocument.name).to.equal('someHomeOfficeWaiverDoc.pdf');
        expect(mappedAppeal.application.previousRemissionDetails[0].remissionEcEvidenceDocuments[0].name).to.equal('someRemissionEcEvidenceDocument1.pdf');
      });
    });

    describe('ftpaApplicationRespondentDocument', () => {
      const caseData: Partial<CaseData> = {
        'ftpaApplicationRespondentDocument':
          {
            'document_url': 'http://dm-store:8080/documents/d8b3ef28-f67f-4859-86e2-1d34dde208bb',
            'document_filename': 'FTPA_RESPONDENT_DECISION_DOCUMENT.PDF',
            'document_binary_url': 'http://dm-store:8080/documents/d8b3ef28-f67f-4859-86e2-1d34dde208bb/binary'
          }
      };

      const appeal: Partial<CcdCaseDetails> = {
        case_data: caseData as CaseData
      };
      it('should map Decide FTPA decision document (respondent)', () => {
        const mappedAppeal = updateAppealService.mapCcdCaseToAppeal(appeal as CcdCaseDetails);

        expect(mappedAppeal.ftpaApplicationRespondentDocument.name).to.equal('FTPA_RESPONDENT_DECISION_DOCUMENT.PDF');
      });
    });

    describe('correctedDecisionAndReasons', () => {
      const caseData: Partial<CaseData> = {
        'correctedDecisionAndReasons': [
          {
            'id': '2',
            'value': {
              'coverLetterDocument': {
                'document_filename': 'PA 50012 2022-bond20-Decision-and-reasons-Cover-letter-AMENDED.PDF',
                'document_url': 'http://dm-store:4506/documents/00000000-0000-0000-0000-000000000001',
                'document_binary_url': 'http://dm-store:4506/documents/00000000-0000-0000-0000-000000000001/binary'
              },
              'dateCoverLetterDocumentUploaded': '2022-01-30',
              'updatedDecisionDate': '2022-01-30'
            }
          },
          {
            'id': '1',
            'value': {
              'coverLetterDocument': {
                'document_filename': 'PA 50012 2022-bond20-Decision-and-reasons-Cover-letter-AMENDED.PDF',
                'document_url': 'http://dm-store:4506/documents/00000000-0000-0000-0000-000000000001',
                'document_binary_url': 'http://dm-store:4506/documents/00000000-0000-0000-0000-000000000001/binary'
              },
              'dateCoverLetterDocumentUploaded': '2022-01-26',
              'documentAndReasonsDocument': {
                'document_filename': 'PA 50012 2022-bond20-Decision-and-reasons-AMENDED.PDF',
                'document_url': 'http://dm-store:4506/documents/00000000-0000-0000-0000-000000000001',
                'document_binary_url': 'http://dm-store:4506/documents/00000000-0000-0000-0000-000000000001/binary'
              },
              'dateDocumentAndReasonsDocumentUploaded': '2022-01-26',
              'summariseChanges': 'Document summarised example',
              'updatedDecisionDate': '2022-01-26'
            }
          }
        ]
      };

      const appeal: Partial<CcdCaseDetails> = {
        case_data: caseData as CaseData
      };
      it('should map correctedDecisionAndReasons collection', () => {
        const mappedAppeal = updateAppealService.mapCcdCaseToAppeal(appeal as CcdCaseDetails);
        expect(mappedAppeal.updatedDecisionAndReasons).to.be.length(2);
      });
    });

    describe('mapMakeApplicationsToSession', () => {
      const caseData: Partial<CaseData> = {
        makeAnApplications:
          [
            {
              id: '1', value: {
                date: '2023-01-01',
                type: 'refusalOfRemoval24w',
                state: 'someSate',
                details: 'somedetails',
                decision: 'somedec',
                evidence: [{
                  id: '2',
                  value: {
                    document_url: 'http://dm-store:8080/documents/d8b3ef28-f67f-4859-86e2-1d34dde208bb',
                    document_filename: 'EVIDENCE.PDF',
                    document_binary_url: 'http://dm-store:8080/documents/d8b3ef28-f67f-4859-86e2-1d34dde208bb/binary'
                  }
                }],
                applicant: 'Appellant',
                applicantRole: 'Appellant',
                refusalOfRemoval24wDocument: {
                  document_url: 'http://dm-store:8080/documents/d8b3ef28-f67f-4859-86e2-1d34dde208bb',
                  document_filename: 'DECISION_DOCUMENT.PDF',
                  document_binary_url: 'http://dm-store:8080/documents/d8b3ef28-f67f-4859-86e2-1d34dde208bb/binary'
                }
              }
            }
          ]
      };

      const appeal: Partial<CcdCaseDetails> = {
        case_data: caseData as CaseData
      };

      it('should map Decide FTPA decision document (respondent)', () => {
        const mappedAppeal = updateAppealService.mapCcdCaseToAppeal(appeal as CcdCaseDetails);

        expect(mappedAppeal.makeAnApplications.length).to.equal(1);
        expect(mappedAppeal.makeAnApplications[0].value.refusalOfRemoval24wDocument.name).to.equal('DECISION_DOCUMENT.PDF');
      });
    });

    describe('remittalDocuments', () => {
      const caseData: Partial<CaseData> = {
        'remittalDocuments': [
          {
            id: '1',
            value: {
              decisionDocument: {
                document: {
                  'document_filename': 'CA-2023-000001-Decision-to-remit.pdf',
                  'document_url': 'http://dm-store:4506/documents/00000000-0000-0000-0000-000000000001',
                  'document_binary_url': 'http://dm-store:4506/documents/00000000-0000-0000-0000-000000000001/binary'
                },
                dateUploaded: '2024-04-09'
              },
              'otherRemittalDocs': [
                {
                  id: '11',
                  value: {
                    document: {
                      'document_filename': 'upload_test_add_doc.pdf',
                      'document_url': 'http://dm-store:4506/documents/00000000-0000-0000-0000-000000000002',
                      'document_binary_url': 'http://dm-store:4506/documents/00000000-0000-0000-0000-000000000002/binary'
                    },
                    description: 'Test description 1',
                    dateUploaded: '2024-04-09'
                  }
                }
              ]
            }
          },
          {
            id: '2',
            value: {
              decisionDocument: {
                document: {
                  'document_filename': 'CA-2023-000002-Decision-to-remit.pdf',
                  'document_url': 'http://dm-store:4506/documents/00000000-0000-0000-0000-000000000003',
                  'document_binary_url': 'http://dm-store:4506/documents/00000000-0000-0000-0000-000000000003/binary'
                },
                dateUploaded: '2024-04-10'
              },
              'otherRemittalDocs': [
                {
                  id: '21',
                  value: {
                    document: {
                      'document_filename': 'upload_test_add_doc.pdf',
                      'document_url': 'http://dm-store:4506/documents/00000000-0000-0000-0000-000000000004',
                      'document_binary_url': 'http://dm-store:4506/documents/00000000-0000-0000-0000-000000000004/binary'
                    },
                    description: 'Test description 2',
                    dateUploaded: '2024-04-10'
                  }
                }
              ]
            }
          }
        ]
      };

      const appeal: Partial<CcdCaseDetails> = {
        case_data: caseData as CaseData
      };
      it('should map remittalDocuments collection', () => {
        const mappedAppeal = updateAppealService.mapCcdCaseToAppeal(appeal as CcdCaseDetails);
        expect(mappedAppeal.remittalDocuments).to.be.length(2);
      });
    });

    describe('map appellant or witness details from caseData for interpreter information', () => {
      const witness1: WitnessDetails = { witnessPartyId: '1', witnessName: 'witness', witnessFamilyName: '1' };
      const witness2: WitnessDetails = { witnessPartyId: '2', witnessName: 'witness', witnessFamilyName: '2' };

      function getMappedAppeal(caseData: Partial<CaseData>): any {
        const appeal: Partial<CcdCaseDetails> = {
          case_data: caseData as CaseData
        };
        return updateAppealService.mapCcdCaseToAppeal(appeal as CcdCaseDetails);
      }

      it('map the witnessDetails to witnessNames', () => {

        const caseData: Partial<CaseData> = {
          witnessDetails: [
            { id: '1', value: witness1 },
            { id: '2', value: witness2 }
          ]
        };
        const mappedAppeal = getMappedAppeal(caseData);

        expect(mappedAppeal.hearingRequirements.witnessNames).to.be.length(caseData.witnessDetails.length);
      });

      it('map the appellant interpreter information', () => {

        const caseData: Partial<CaseData> = {
          appellantInterpreterLanguageCategory: ['spokenLanguageInterpreter', 'signLanguageInterpreter'],
          appellantInterpreterSpokenLanguage: { languageRefData: { value: { label: 'Maghreb', code: 'ara-mag' } } },
          appellantInterpreterSignLanguage: {
            languageManualEntry: ['Yes'],
            languageManualEntryDescription: 'input sign language manually'
          }
        };

        const mappedAppeal = getMappedAppeal(caseData);

        expect(mappedAppeal.hearingRequirements.appellantInterpreterLanguageCategory).to.deep.eq(caseData.appellantInterpreterLanguageCategory);
        expect(mappedAppeal.hearingRequirements.appellantInterpreterSpokenLanguage).to.deep.eq(caseData.appellantInterpreterSpokenLanguage);
        expect(mappedAppeal.hearingRequirements.appellantInterpreterSignLanguage).to.deep.eq(caseData.appellantInterpreterSignLanguage);
      });

      it('map the witness interpreter information', () => {

        const caseData: Partial<CaseData> = {
          isAnyWitnessInterpreterRequired: 'Yes',
          witness1: witness1,
          witness2: witness2,
          witnessListElement2: {
            'value': [{ 'code': 'witness 2', 'label': 'witness 2' }],
            'list_items': [{ 'code': 'witness 2', 'label': 'witness 2' }]
          },
          witness2InterpreterLanguageCategory: ['spokenLanguageInterpreter', 'signLanguageInterpreter'],
          witness2InterpreterSpokenLanguage: { languageRefData: { value: { label: 'Maghreb', code: 'ara-mag' } } },
          witness2InterpreterSignLanguage: {
            languageManualEntry: ['Yes'],
            languageManualEntryDescription: 'input sign language manually'
          }
        };

        const mappedAppeal = getMappedAppeal(caseData);

        expect(mappedAppeal.hearingRequirements.isAnyWitnessInterpreterRequired).to.have.eq(true);
        expect(mappedAppeal.hearingRequirements.witness1).to.deep.eq(caseData.witness1);
        expect(mappedAppeal.hearingRequirements.witness2).to.deep.eq(caseData.witness2);
        expect(mappedAppeal.hearingRequirements.witnessListElement2).to.deep.eq(caseData.witnessListElement2);
        expect(mappedAppeal.hearingRequirements.witness2InterpreterSpokenLanguage).to.deep.eq(caseData.witness2InterpreterSpokenLanguage);
        expect(mappedAppeal.hearingRequirements.witness2InterpreterSignLanguage).to.deep.eq(caseData.witness2InterpreterSignLanguage);
      });
    });

    describe('map non-legal rep details from caseData to appeal', () => {
      function getMappedAppeal(caseData: Partial<CaseData>): any {
        const appeal: Partial<CcdCaseDetails> = {
          case_data: caseData as CaseData
        };
        return updateAppealService.mapCcdCaseToAppeal(appeal as CcdCaseDetails);
      }

      it('do nothing if no details present', () => {
        const caseData: Partial<CaseData> = {};
        const mappedAppeal = getMappedAppeal(caseData);

        expect(mappedAppeal.nlrDetails).to.be.null;
        expect(mappedAppeal.nlrDetails || 'none').to.equal('none');
      });

      it('map correctly if full details present with full addressUk isSponsorSameAsNlr', () => {
        const caseData: Partial<CaseData> = {
          isSponsorSameAsNlr: 'Yes',
          nlrDetails: {
            givenNames: 'givenNames',
            familyName: 'familyName',
            emailAddress: 'emailAddress',
            phoneNumber: 'phoneNumber',
            idamId: 'idamId',
            addressUk: {
              AddressLine1: 'AddressLine1',
              AddressLine2: 'AddressLine2',
              PostTown: 'PostTown',
              PostCode: 'PostCode',
              County: 'County',
              Country: 'Country'
            },
          }
        };
        const mappedAppeal = getMappedAppeal(caseData);

        expect(mappedAppeal.nlrDetails.givenNames).to.equal('givenNames');
        expect(mappedAppeal.nlrDetails.familyName).to.equal('familyName');
        expect(mappedAppeal.nlrDetails.emailAddress).to.equal('emailAddress');
        expect(mappedAppeal.nlrDetails.phoneNumber).to.equal('phoneNumber');
        expect(mappedAppeal.nlrDetails.idamId).to.equal('idamId');
        expect(mappedAppeal.nlrDetails.addressUk.line1).to.equal('AddressLine1');
        expect(mappedAppeal.nlrDetails.addressUk.line2).to.equal('AddressLine2');
        expect(mappedAppeal.nlrDetails.addressUk.city).to.equal('PostTown');
        expect(mappedAppeal.nlrDetails.addressUk.county).to.equal('County');
        expect(mappedAppeal.nlrDetails.addressUk.postcode).to.equal('PostCode');
        expect(mappedAppeal.nlrDetails.address).to.be.null;
        expect(mappedAppeal.nlrDetails.address || 'none').to.equal('none');
      });

      it('map correctly if partial details present with partial addressUk', () => {
        const caseData: Partial<CaseData> = {
          isSponsorSameAsNlr: 'Yes',
          nlrDetails: {
            emailAddress: 'emailAddress',
            phoneNumber: 'phoneNumber',
            addressUk: {
              Country: 'Country'
            },
          }
        };
        const mappedAppeal = getMappedAppeal(caseData);

        expect(mappedAppeal.nlrDetails.givenNames).to.be.null;
        expect(mappedAppeal.nlrDetails.givenNames || 'none').to.equal('none');
        expect(mappedAppeal.nlrDetails.familyName).to.be.null;
        expect(mappedAppeal.nlrDetails.familyName || 'none').to.equal('none');
        expect(mappedAppeal.nlrDetails.emailAddress).to.equal('emailAddress');
        expect(mappedAppeal.nlrDetails.phoneNumber).to.equal('phoneNumber');
        expect(mappedAppeal.nlrDetails.idamId).to.be.null;
        expect(mappedAppeal.nlrDetails.idamId || 'none').to.equal('none');
        expect(mappedAppeal.nlrDetails.addressUk.line1).to.be.null;
        expect(mappedAppeal.nlrDetails.addressUk.line1 || 'none').to.equal('none');
        expect(mappedAppeal.nlrDetails.addressUk.line2).to.be.null;
        expect(mappedAppeal.nlrDetails.addressUk.line2 || 'none').to.equal('none');
        expect(mappedAppeal.nlrDetails.addressUk.city).to.be.null;
        expect(mappedAppeal.nlrDetails.addressUk.city || 'none').to.equal('none');
        expect(mappedAppeal.nlrDetails.addressUk.county).to.be.null;
        expect(mappedAppeal.nlrDetails.addressUk.county || 'none').to.equal('none');
        expect(mappedAppeal.nlrDetails.addressUk.postcode).to.be.null;
        expect(mappedAppeal.nlrDetails.addressUk.postcode || 'none').to.equal('none');
        expect(mappedAppeal.nlrDetails.address).to.be.null;
        expect(mappedAppeal.nlrDetails.address || 'none').to.equal('none');
      });

      it('map correctly if full details present with address text area for no isSponsorSameAsNlr', () => {
        const caseData: Partial<CaseData> = {
          isSponsorSameAsNlr: 'No',
          nlrDetails: {
            givenNames: 'givenNames',
            familyName: 'familyName',
            emailAddress: 'emailAddress',
            phoneNumber: 'phoneNumber',
            idamId: 'idamId',
            address: 'some address'
          }
        };
        const mappedAppeal = getMappedAppeal(caseData);

        expect(mappedAppeal.nlrDetails.givenNames).to.equal('givenNames');
        expect(mappedAppeal.nlrDetails.familyName).to.equal('familyName');
        expect(mappedAppeal.nlrDetails.emailAddress).to.equal('emailAddress');
        expect(mappedAppeal.nlrDetails.phoneNumber).to.equal('phoneNumber');
        expect(mappedAppeal.nlrDetails.idamId).to.equal('idamId');
        expect(mappedAppeal.nlrDetails.addressUk).to.be.null;
        expect(mappedAppeal.nlrDetails.addressUk || 'none').to.equal('none');
        expect(mappedAppeal.nlrDetails.address).to.equal('some address');
      });
    });

    it('converts qmLegalRepresentativeQueries', () => {
      const caseData: Partial<CaseData> = {
        qmLegalRepresentativeQueries: {
          roleOnCase: 'someRole',
          caseMessages: [
            {
              value: {
                id: '1',
                body: 'Test message',
                name: 'John Smith',
                subject: 'Test subject',
                createdBy: 'John Smith',
                createdOn: '2026-01-01',
                messageType: 'NewQuery',
                isHearingRelated: 'Yes',
                attachments: [{
                  'value': {
                    'document_binary_url': 'someurl/binary',
                    'document_filename': 'name',
                    'document_url': 'someurl'
                  }
                }]
              }
            }
          ]
        }
      } as Partial<CaseData>;

      const appeal: Partial<CcdCaseDetails> = {
        case_data: caseData as CaseData
      };

      const appealData = updateAppealService.mapCcdCaseToAppeal(appeal as CcdCaseDetails);

      expect(appealData.qmLegalRepresentativeQueries.roleOnCase).to.equal('someRole');
      expect(appealData.qmLegalRepresentativeQueries.caseMessages).to.have.lengthOf(1);
      expect(appealData.qmLegalRepresentativeQueries.caseMessages[0]).to.deep.contain(
        {
          id: '1',
          body: 'Test message',
          name: 'John Smith',
          subject: 'Test subject',
          createdBy: 'John Smith',
          createdOn: '2026-01-01',
          messageType: 'NewQuery',
          isHearingRelated: 'Yes'
        });
      expect(appealData.qmLegalRepresentativeQueries.caseMessages[0].attachments).to.have.lengthOf(1);
      expect(appealData.qmLegalRepresentativeQueries.caseMessages[0].attachments[0].name).to.equal('name');
    });

    it('converts qmLegalRepresentativeQueries with attachments', () => {
      const caseData: Partial<CaseData> = {
        qmLegalRepresentativeQueries: {
          roleOnCase: 'someRole',
          caseMessages: [
            {
              value: {
                id: '1',
                body: 'Test message',
                name: 'John Smith',
                subject: 'Test subject',
                createdBy: 'John Smith',
                createdOn: '2026-01-01',
                messageType: 'NewQuery',
                isHearingRelated: 'Yes',
                hearingDate: '2027-01-01',
                isClosed: 'Yes',
                parentId: 'some-id',
                attachments: [{
                  'value': {
                    'document_binary_url': 'someurl/binary',
                    'document_filename': 'name',
                    'document_url': 'someurl'
                  }
                }]
              }
            }
          ]
        }
      } as Partial<CaseData>;

      const appeal: Partial<CcdCaseDetails> = {
        case_data: caseData as CaseData
      };

      const appealData = updateAppealService.mapCcdCaseToAppeal(appeal as CcdCaseDetails);

      expect(appealData.qmLegalRepresentativeQueries.roleOnCase).to.equal('someRole');
      expect(appealData.qmLegalRepresentativeQueries.caseMessages).to.have.lengthOf(1);
      expect(appealData.qmLegalRepresentativeQueries.caseMessages[0]).to.deep.contain(
        {
          id: '1',
          body: 'Test message',
          name: 'John Smith',
          subject: 'Test subject',
          createdBy: 'John Smith',
          createdOn: '2026-01-01',
          messageType: 'NewQuery',
          isHearingRelated: 'Yes'
        });
      expect(appealData.qmLegalRepresentativeQueries.caseMessages[0].attachments).to.have.lengthOf(1);
      expect(appealData.qmLegalRepresentativeQueries.caseMessages[0].attachments[0].name).to.equal('name');
    });

    it('converts qmLegalRepresentativeQueries without attachments', () => {
      const caseData: Partial<CaseData> = {
        qmLegalRepresentativeQueries: {
          roleOnCase: 'someRole',
          caseMessages: [
            {
              value: {
                id: '1',
                body: 'Test message',
                name: 'John Smith',
                subject: 'Test subject',
                createdBy: 'John Smith',
                createdOn: '2026-01-01',
                messageType: 'NewQuery',
                isHearingRelated: 'Yes',
                hearingDate: '2027-01-01',
                isClosed: 'Yes',
                parentId: 'some-id',
                attachments: []
              }
            }
          ]
        }
      } as Partial<CaseData>;

      const appeal: Partial<CcdCaseDetails> = {
        case_data: caseData as CaseData
      };

      const appealData = updateAppealService.mapCcdCaseToAppeal(appeal as CcdCaseDetails);

      expect(appealData.qmLegalRepresentativeQueries.roleOnCase).to.equal('someRole');
      expect(appealData.qmLegalRepresentativeQueries.caseMessages).to.have.lengthOf(1);
      expect(appealData.qmLegalRepresentativeQueries.caseMessages[0]).to.deep.contain(
        {
          id: '1',
          body: 'Test message',
          name: 'John Smith',
          subject: 'Test subject',
          createdBy: 'John Smith',
          createdOn: '2026-01-01',
          messageType: 'NewQuery',
          isHearingRelated: 'Yes',
          hearingDate: '2027-01-01',
          isClosed: 'Yes',
          parentId: 'some-id'
        });
      expect(appealData.qmLegalRepresentativeQueries.caseMessages[0].attachments).to.have.lengthOf(0);
    });

  });

  describe('map the refundConfirmationApplied from Yes value', () => {
    const testData = [
      {
        value: 'Yes',
        expectation: true
      },
      {
        value: 'No',
        expectation: false
      },
      {
        value: null,
        expectation: undefined
      }
    ];

    testData.forEach(({ value, expectation }) => {
      it(`mapped value should be ${expectation}`, () => {
        const caseData: Partial<CaseData> = {
          'refundConfirmationApplied': value
        };

        const appeal: Partial<CcdCaseDetails> = {
          case_data: caseData as CaseData
        };
        const mappedAppeal = updateAppealService.mapCcdCaseToAppeal(appeal as CcdCaseDetails);
        expect(mappedAppeal.application.refundConfirmationApplied).to.equal(expectation);
      });
    });
  });

  describe('remissionRejectedDatePlus14days and amountLeftToPay mappings', () => {
    const caseData: Partial<CaseData> = {
      'remissionRejectedDatePlus14days': '2022-01-26',
      'amountLeftToPay': '4000'
    };

    const appeal: Partial<CcdCaseDetails> = {
      case_data: caseData as CaseData
    };

    it('should map remissionRejectedDatePlus14days and amountLeftToPay', () => {
      const mappedAppeal = updateAppealService.mapCcdCaseToAppeal(appeal as CcdCaseDetails);

      expect(mappedAppeal.application.amountLeftToPay).to.equal('4000');
      expect(mappedAppeal.application.remissionRejectedDatePlus14days).to.equal('2022-01-26');
    });
  });

  describe('mapAdditionalEvidenceDocumentsToDocumentsCaseData', () => {
    it('should map additional evidence documents to documents case data', () => {
      const evidences: AdditionalEvidenceDocument[] = [
        { fileId: '1', name: 'doc1.pdf', description: 'Document 1' },
        { fileId: '2', name: 'doc2.pdf' } // No description provided
      ];

      const documentMap: DocumentMap[] = [
        {
          id: '1', url: 'http://example.com/doc1',
          name: '',
          documentUploadDate: ''
        },
        {
          id: '2', url: 'http://example.com/doc2',
          name: '',
          documentUploadDate: ''
        }
      ];

      const expected: Collection<Document>[] = [
        {
          id: '1',
          value: {
            description: 'Document 1',
            document: {
              document_filename: 'doc1.pdf',
              document_url: 'http://example.com/doc1',
              document_binary_url: 'http://example.com/doc1/binary'
            }
          } as Document
        },
        {
          id: '2',
          value: {
            description: 'additionalEvidenceDocument',
            document: {
              document_filename: 'doc2.pdf',
              document_url: 'http://example.com/doc2',
              document_binary_url: 'http://example.com/doc2/binary'
            }
          } as Document
        }
      ];

      const result = updateAppealService.mapAdditionalEvidenceDocumentsToDocumentsCaseData(evidences, documentMap);

      expect(result).to.be.length(2);
    });
  });

  describe('submitEvent', () => {
    let expectedCaseData: Partial<CaseData>;
    let ccdService2: Partial<CcdService>;
    let idamService2: IdamService;
    let updateAppealServiceBis: UpdateAppealService;
    const headers = {
      userToken,
      serviceToken
    };

    beforeEach(() => {
      req = {
        idam: {
          userDetails: {
            uid: userId
          }
        },
        session: {
          appeal: {
            appealStatus: 'appealStarted',
            application: {
              appellantInUk: 'undefined',
              homeOfficeRefNumber: 'newRef',
              outsideUkWhenApplicationMade: 'No',
              hasSponsor: 'No',
              sponsorGivenNames: 'ABC XYZ',
              sponsorFamilyName: 'ABC XYZ',
              sponsorNameForDisplay: 'ABC XYZ',
              sponsorAuthorisation: 'ABC XYZ',
              gwfReferenceNumber: '',
              appealType: 'appealType',
              dateLetterSent: {
                year: '2019',
                month: '12',
                day: '11'
              },
              dateClientLeaveUk: {
                year: '2019',
                month: '12',
                day: '15'
              },
              decisionLetterReceivedDate: {
                year: '2019',
                month: '12',
                day: '11'
              },
              isAppealLate: true,
              lateAppeal: {
                reason: 'a reason',
                evidence: {
                  name: 'somefile.png',
                  fileId: '00000000-0000-0000-0000-000000000000',
                  dateUploaded: '2020-01-01',
                  'description': 'Some evidence 1',
                  'tag': 'additionalEvidence'
                }
              },
              personalDetails: {
                givenNames: 'givenNames',
                familyName: 'familyName',
                dob: {
                  year: '1980',
                  month: '1',
                  day: '2'
                },
                nationality: 'nationality',
                address: {
                  line1: '60 Beautiful Street',
                  line2: 'Flat 2',
                  city: 'London',
                  postcode: 'W1W 7RT',
                  county: 'London'
                }
              },
              contactDetails: {
                email: 'email@example.net',
                wantsEmail: true,
                phone: '07123456789',
                wantsSms: false
              },
              addressLookup: {},
              remissionOption: 'test',
              asylumSupportRefNumber: 'test',
              feeSupportPersisted: true,
              helpWithFeesOption: 'test',
              helpWithFeesRefNumber: 'HWF-123',
              localAuthorityLetters: [{
                name: 'somefile.png',
                fileId: '00000000-0000-0000-0000-000000000000',
                dateUploaded: '2020-01-01',
                'description': 'Some evidence 1',
                'tag': 'additionalEvidence'
              }],
              lateRemissionOption: 'test',
              lateAsylumSupportRefNumber: 'test',
              lateHelpWithFeesOption: 'test',
              lateHelpWithFeesRefNumber: 'HWF-123',
              lateLocalAuthorityLetters: [{
                name: 'somefile.png',
                fileId: '00000000-0000-0000-0000-000000000000',
                dateUploaded: '2020-01-01',
                'description': 'Some evidence 1',
                'tag': 'additionalEvidence'
              }],
              remissionDecision: 'approved',
              deportationOrderOptions: 'Yes'
            } as AppealApplication,
            reasonsForAppeal: {
              applicationReason: 'I\'ve decided to appeal because ...',
              uploadDate: '2020-01-02',
              evidences: [
                {
                  fileId: '00000000-0000-0000-0000-000000000001',
                  name: 'File1.png',
                  dateUploaded: '2020-01-01',
                  description: 'Some evidence 1'
                },
                {
                  fileId: '00000000-0000-0000-0000-000000000002',
                  name: 'File2.png',
                  dateUploaded: '2020-02-02',
                  description: 'Some evidence 2'
                }
              ] as Evidence[]
            },
            documentMap: [
              {
                id: '00000000-0000-0000-0000-000000000000',
                url: 'http://dm-store:4506/documents/00000000-0000-0000-0000-000000000000'
              },
              {
                id: '00000000-0000-0000-0000-000000000001',
                url: 'http://dm-store:4506/documents/00000000-0000-0000-0000-000000000001'
              },
              {
                id: '00000000-0000-0000-0000-000000000002',
                url: 'http://dm-store:4506/documents/00000000-0000-0000-0000-000000000002'
              }
            ],
            askForMoreTime: {
              reason: 'ask for more time reason',
              evidence: []
            }
          } as Appeal,
          ccdCaseId: caseId
        } as Partial<session.Session>
      } as Partial<Request>;

      ccdService2 = {
        updateAppeal: sandbox.stub()
      };
      idamService2 = {
        getUserToken: sandbox.stub().returns(userToken)
      };
      documentManagementService = new DocumentManagementService(authenticationService);
      updateAppealServiceBis = new UpdateAppealService(ccdService2 as CcdService, authenticationService, systemAuthenticationService, null, documentManagementService);
      expectedCaseData = {
        'asylumSupportReference': null,
        'helpWithFeesReferenceNumber': null,
        'feeRemissionType': null,
        asylumSupportDocument: null,
        section17Document: null,
        section20Document: null,
        homeOfficeWaiverDocument: null,
        remissionEcEvidenceDocuments: null,
        legalAidAccountNumber: null,
        exceptionalCircumstances: null,
        'journeyType': 'aip',
        'homeOfficeReferenceNumber': 'newRef',
        'appellantInUk': 'undefined',
        'outsideUkWhenApplicationMade': 'No',
        'gwfReferenceNumber': '',
        'homeOfficeDecisionDate': '2019-12-11',
        'submissionOutOfTime': 'Yes',
        'recordedOutOfTimeDecision': 'No',
        'applicationOutOfTimeExplanation': 'a reason',
        'applicationOutOfTimeDocument': {
          'document_filename': 'somefile.png',
          'document_url': 'http://dm-store:4506/documents/00000000-0000-0000-0000-000000000000',
          'document_binary_url': 'http://dm-store:4506/documents/00000000-0000-0000-0000-000000000000/binary',
          'dateUploaded': '2020-01-01'
        },
        'appellantGivenNames': 'givenNames',
        'appellantFamilyName': 'familyName',
        'appellantDateOfBirth': '1980-01-02',
        'dateClientLeaveUk': '2019-12-15',
        'decisionLetterReceivedDate': '2019-12-11',
        'appellantNationalities': [
          {
            'value': {
              'code': 'nationality'
            }
          }
        ],
        'appellantAddress': {
          'AddressLine1': '60 Beautiful Street',
          'AddressLine2': 'Flat 2',
          'PostTown': 'London',
          'County': 'London',
          'PostCode': 'W1W 7RT',
          'Country': 'United Kingdom'
        },
        'appellantHasFixedAddress': 'Yes',
        'appealType': 'appealType',
        'remissionOption': 'test',
        'asylumSupportRefNumber': 'test',
        'helpWithFeesOption': 'test',
        'helpWithFeesRefNumber': 'HWF-123',
        'localAuthorityLetters': [
          {
            'id': '00000000-0000-0000-0000-000000000000',
            'value': {
              'dateUploaded': '2020-01-01',
              'description': 'Some evidence 1',
              'tag': 'additionalEvidence',
              'document': {
                'document_filename': 'somefile.png',
                'document_url': 'http://dm-store:4506/documents/00000000-0000-0000-0000-000000000000',
                'document_binary_url': 'http://dm-store:4506/documents/00000000-0000-0000-0000-000000000000/binary'
              }
            }
          }
        ],
        'feeSupportPersisted': 'Yes',
        'appellantEmailAddress': 'email@example.net',
        'subscriptions': [
          {
            'value': {
              'subscriber': 'appellant',
              'wantsEmail': 'Yes',
              'email': 'email@example.net',
              'wantsSms': 'No',
              'mobileNumber': null
            }
          }
        ],
        'hasSponsor': 'No',
        'sponsorGivenNames': 'ABC XYZ',
        'sponsorFamilyName': 'ABC XYZ',
        'sponsorNameForDisplay': 'ABC XYZ',
        'sponsorAuthorisation': 'ABC XYZ',
        'deportationOrderOptions': 'Yes',
        'reasonsForAppealDecision': 'I\'ve decided to appeal because ...',
        'reasonsForAppealDocuments': [
          {
            'value': {
              'dateUploaded': '2020-01-01',
              'description': 'Some evidence 1',
              'tag': 'additionalEvidence',
              'document': {
                'document_filename': 'File1.png',
                'document_url': 'http://dm-store:4506/documents/00000000-0000-0000-0000-000000000001',
                'document_binary_url': 'http://dm-store:4506/documents/00000000-0000-0000-0000-000000000001/binary'
              }
            }
          },
          {
            'value': {
              'dateUploaded': '2020-02-02',
              'description': 'Some evidence 2',
              'tag': 'additionalEvidence',
              'document': {
                'document_filename': 'File2.png',
                'document_url': 'http://dm-store:4506/documents/00000000-0000-0000-0000-000000000002',
                'document_binary_url': 'http://dm-store:4506/documents/00000000-0000-0000-0000-000000000002/binary'
              }
            }
          }
        ],
        'reasonsForAppealDateUploaded': '2020-01-02',
        'submitTimeExtensionReason': 'ask for more time reason',
        'submitTimeExtensionEvidence': []
      };
    });

    it('updates case with ccd', async () => {
      await updateAppealServiceBis.submitEvent(Events.EDIT_APPEAL, req as Request);
      expect(req.session.refreshCasesList).to.equal(true);
      expect(ccdService2.updateAppeal).to.be.calledWith(
        Events.EDIT_APPEAL,
        userId,
        {
          id: caseId,
          state: 'appealStarted',
          case_data: expectedCaseData
        },
        headers);
    });

    it('submits case with ccd', async () => {
      await updateAppealServiceBis.submitEvent(Events.SUBMIT_APPEAL, req as Request);
      expect(req.session.refreshCasesList).to.equal(true);
      expect(ccdService2.updateAppeal).to.be.calledWith(
        Events.SUBMIT_APPEAL,
        userId,
        {
          id: caseId,
          state: 'appealStarted',
          case_data: expectedCaseData
        },
        headers);
    });

    it('submits ReasonsForAppeal with ccd', async () => {
      await updateAppealServiceBis.submitEvent(Events.SUBMIT_REASONS_FOR_APPEAL, req as Request);
      expect(req.session.refreshCasesList).to.equal(true);
      expect(ccdService2.updateAppeal).to.be.calledWith(
        Events.SUBMIT_REASONS_FOR_APPEAL,
        userId,
        {
          id: caseId,
          state: 'appealStarted',
          case_data: expectedCaseData
        },
        headers);
    });

    it('submits cmaRequirements with ccd', async () => {

      req.session.appeal.appealStatus = 'awaitingCmaRequirements';
      req.session.appeal.cmaRequirements = {
        accessNeeds: {
          isInterpreterServicesNeeded: true,
          interpreterLanguage: {
            language: 'Afar',
            languageDialect: 'A dialect'
          },
          isHearingRoomNeeded: true,
          isHearingLoopNeeded: true
        },
        otherNeeds: {
          multimediaEvidence: true,
          bringOwnMultimediaEquipment: false,
          bringOwnMultimediaEquipmentReason: 'I do not own the equipment',
          singleSexAppointment: true,
          singleSexTypeAppointment: 'All female',
          singleSexAppointmentReason: 'The reason why I will need an all-female',
          privateAppointment: true,
          privateAppointmentReason: 'The reason why I would need a private appointment',
          healthConditions: true,
          healthConditionsReason: 'Reason for mental health conditions',
          pastExperiences: true,
          pastExperiencesReason: 'Past experiences description',
          anythingElse: true,
          anythingElseReason: 'Anything else description'
        },
        datesToAvoid: {
          isDateCannotAttend: true,
          dates: [
            {
              date: {
                day: '23',
                month: '06',
                year: '2020'
              },
              reason: 'I have an important appointment on this day'
            },
            {
              date: {
                day: '24',
                month: '06',
                year: '2020'
              },
              reason: 'I need this day off'
            }
          ]
        }

      } as CmaRequirements;
      await updateAppealServiceBis.submitEvent(Events.SUBMIT_CMA_REQUIREMENTS, req as Request);
      expect(req.session.refreshCasesList).to.equal(true);

      expectedCaseData = {
        ...expectedCaseData,
        datesToAvoid: [{
          value: {
            dateToAvoid: '2020-06-23',
            dateToAvoidReason: 'I have an important appointment on this day'
          }
        }, {
          value: { dateToAvoid: '2020-06-24', dateToAvoidReason: 'I need this day off' }
        }],
        datesToAvoidYesNo: 'Yes',
        inCameraCourt: 'Yes',
        inCameraCourtDescription: 'The reason why I would need a private appointment',
        interpreterLanguage: [{ value: { language: 'Afar', languageDialect: 'A dialect' } }],
        isHearingLoopNeeded: 'Yes',
        isHearingRoomNeeded: 'Yes',
        isInterpreterServicesNeeded: 'Yes',
        multimediaEvidence: 'Yes',
        multimediaEvidenceDescription: 'I do not own the equipment',
        pastExperiences: 'Yes',
        pastExperiencesDescription: 'Past experiences description',
        physicalOrMentalHealthIssues: 'Yes',
        physicalOrMentalHealthIssuesDescription: 'Reason for mental health conditions',
        singleSexCourt: 'Yes',
        singleSexCourtType: 'All female',
        singleSexCourtTypeDescription: 'The reason why I will need an all-female',
        additionalRequests: 'Yes',
        additionalRequestsDescription: 'Anything else description'
      };
      expect(ccdService2.updateAppeal).to.be.calledWith(
        Events.SUBMIT_CMA_REQUIREMENTS,
        userId,
        {
          id: caseId,
          state: 'awaitingCmaRequirements',
          case_data: expectedCaseData
        },
        headers);
    });

    it('submits hearingRequirements with ccd', async () => {

      expectedCaseData = {
        ...expectedCaseData,
        datesToAvoid: [{
          value: {
            dateToAvoid: '2020-06-23',
            dateToAvoidReason: 'I have an important appointment on this day'
          }
        }, {
          value: { dateToAvoid: '2020-06-24', dateToAvoidReason: 'I need this day off' }
        }],
        datesToAvoidYesNo: 'Yes',
        inCameraCourt: 'Yes',
        inCameraCourtDescription: 'The reason why I would need a private appointment',
        interpreterLanguage: [{ value: { language: 'Afar', languageDialect: 'A dialect' } }],
        isHearingLoopNeeded: 'Yes',
        isHearingRoomNeeded: 'Yes',
        remoteVideoCall: 'Yes',
        remoteVideoCallDescription: 'Join Hearing by video call',
        isInterpreterServicesNeeded: 'Yes',
        multimediaEvidence: 'Yes',
        bringOwnMultimediaEquipment: 'No',
        multimediaEvidenceDescription: 'I do not own the equipment',
        pastExperiences: 'Yes',
        pastExperiencesDescription: 'Past experiences description',
        physicalOrMentalHealthIssues: 'Yes',
        physicalOrMentalHealthIssuesDescription: 'Reason for mental health conditions',
        singleSexCourt: 'Yes',
        singleSexCourtType: 'All female',
        singleSexCourtTypeDescription: 'The reason why I will need an all-female',
        additionalRequests: 'Yes',
        additionalRequestsDescription: 'Anything else description'
      };

      req.session.appeal = updateAppealService.mapCcdCaseToAppeal({
        id: caseId,
        state: 'submitHearingRequirements',
        case_data: expectedCaseData as CaseData
      });

      const expectedHearingRequirements = {
        'datesToAvoid': {
          'dates': [
            {
              'date': {
                'day': '23',
                'month': '6',
                'year': '2020'
              },
              'reason': 'I have an important appointment on this day'
            },
            {
              'date': {
                'day': '24',
                'month': '6',
                'year': '2020'
              },
              'reason': 'I need this day off'
            }
          ],
          'isDateCannotAttend': true
        },
        'interpreterLanguages': [
          {
            'language': 'Afar',
            'languageDialect': 'A dialect'
          }
        ],
        'isHearingLoopNeeded': true,
        'isHearingRoomNeeded': true,
        'isInterpreterServicesNeeded': true,
        'otherNeeds': {
          'anythingElse': true,
          'anythingElseReason': 'Anything else description',
          'bringOwnMultimediaEquipment': false,
          'bringOwnMultimediaEquipmentReason': 'I do not own the equipment',
          'healthConditions': true,
          'healthConditionsReason': 'Reason for mental health conditions',
          'multimediaEvidence': true,
          'pastExperiences': true,
          'pastExperiencesReason': 'Past experiences description',
          'privateAppointment': true,
          'privateAppointmentReason': 'The reason why I would need a private appointment',
          'singleSexAppointment': true,
          'singleSexAppointmentReason': 'The reason why I will need an all-female',
          'singleSexTypeAppointment': 'All female',
          'remoteVideoCall': true,
          'remoteVideoCallDescription': 'Join Hearing by video call'
        }
      };
      expect(req.session.appeal.hearingRequirements).to.deep.equal(expectedHearingRequirements);
    });

    it('submits hearingRequirements with otherNeeds', async () => {

      req.session.appeal.appealStatus = 'submitHearingRequirements';
      req.session.appeal.hearingRequirements = {

        otherNeeds: {
          multimediaEvidence: true,
          bringOwnMultimediaEquipment: false,
          bringOwnMultimediaEquipmentReason: 'I do not own the equipment',
          singleSexAppointment: true,
          singleSexTypeAppointment: 'All female',
          singleSexAppointmentReason: 'The reason why I will need an all-female',
          privateAppointment: true,
          privateAppointmentReason: 'The reason why I would need a private hearing',
          healthConditions: true,
          healthConditionsReason: 'Reason for mental health conditions',
          pastExperiences: true,
          pastExperiencesReason: 'Past experiences description',
          anythingElse: true,
          anythingElseReason: 'Anything else description',
          remoteVideoCall: true,
          remoteVideoCallDescription: 'Why you are not able to join ?'
        }

      } as HearingRequirements;
      const caseData = updateAppealServiceBis.convertToCcdCaseData(req.session.appeal);
      expect(caseData.inCameraCourt).to.equal('Yes');
      expect(caseData.multimediaEvidence).to.equal('Yes');
      expect(caseData.pastExperiences).to.equal('Yes');
      expect(caseData.physicalOrMentalHealthIssues).to.equal('Yes');
      expect(caseData.singleSexCourt).to.equal('Yes');
      expect(caseData.additionalRequests).to.equal('Yes');
      expect(caseData.remoteVideoCall).to.equal('Yes');
    });

    describe('finalDecisionAndReasonsDocuments @legal', () => {
      const caseData: Partial<CaseData> = {
        'finalDecisionAndReasonsDocuments': [
          {
            'id': '2',
            'value': {
              'tag': 'finalDecisionAndReasonsPdf',
              'document': {
                'document_url': 'http://dm-store:8080/documents/ba51fff4-b3c8-485b-b847-6c0962aceaaf',
                'document_filename': 'PA 50012 2022-bond20-Decision-and-reasons-FINAL.pdf',
                'document_binary_url': 'http://dm-store:8080/documents/ba51fff4-b3c8-485b-b847-6c0962aceaaf/binary'
              },
              'suppliedBy': '',
              'description': '',
              'dateUploaded': '2022-01-26'
            }
          },
          {
            'id': '1',
            'value': {
              'tag': 'decisionAndReasonsCoverLetter',
              'document': {
                'document_url': 'http://dm-store:8080/documents/446787de-4b31-43b2-ab40-6d08f1a2934d',
                'document_filename': 'PA 50012 2022-bond20-Decision-and-reasons-Cover-letter.PDF',
                'document_binary_url': 'http://dm-store:8080/documents/446787de-4b31-43b2-ab40-6d08f1a2934d/binary'
              },
              'suppliedBy': '',
              'description': '',
              'dateUploaded': '2022-01-26'
            }
          }
        ]
      };

      const appeal: Partial<CcdCaseDetails> = {
        case_data: caseData as CaseData
      };
      it('should map docs to decision and Reasons documents', () => {
        const mappedAppeal = updateAppealService.mapCcdCaseToAppeal(appeal as CcdCaseDetails);
        expect(mappedAppeal.finalDecisionAndReasonsDocuments).to.be.length(2);
      });
    });

    describe('reheardHearingDocuments', () => {
      const caseData: Partial<CaseData> = {
        'reheardHearingDocumentsCollection': [
          {
            'id': '2',
            'value': {
              'reheardHearingDocs': [
                {
                  'id': '3',
                  'value': {
                    'tag': 'hearingBundle',
                    'document': {
                      'document_url': 'http://dm-store-aat.service.core-compute-aat.internal/documents/b74d55c7-2640-436a-a0d2-57d078fad6db',
                      'document_filename': 'PA 62793 2024-González-remitted-hearing-bundle.pdf',
                      'document_binary_url': 'http://dm-store-aat.service.core-compute-aat.internal/documents/b74d55c7-2640-436a-a0d2-57d078fad6db/binary'
                    },
                    'description': '',
                    'dateUploaded': '2024-06-18'
                  }
                },
                {
                  'id': '2',
                  'value': {
                    'tag': 'caseSummary',
                    'document': {
                      'document_url': 'http://dm-store-aat.service.core-compute-aat.internal/documents/c0e08c6e-82b5-439d-bcd3-4b3fae39cc4d',
                      'document_filename': 'mockFile.pdf',
                      'document_binary_url': 'http://dm-store-aat.service.core-compute-aat.internal/documents/c0e08c6e-82b5-439d-bcd3-4b3fae39cc4d/binary'
                    },
                    'description': 'case summary reheard 2',
                    'dateUploaded': '2024-06-18'
                  }
                },
                {
                  'id': '1',
                  'value': {
                    'tag': 'reheardHearingNotice',
                    'document': {
                      'document_url': 'http://dm-store-aat.service.core-compute-aat.internal/documents/0ae399f0-060e-4eaf-9d66-3d5f8594582a',
                      'document_filename': 'PA 62793 2024-Gonzlez-hearing-notice.PDF',
                      'document_binary_url': 'http://dm-store-aat.service.core-compute-aat.internal/documents/0ae399f0-060e-4eaf-9d66-3d5f8594582a/binary'
                    },
                    'suppliedBy': '',
                    'description': '',
                    'dateUploaded': '2024-06-18'
                  }
                }
              ]
            }
          },
          {
            'id': '1',
            'value': {
              'reheardHearingDocs': [
                {
                  'id': '3',
                  'value': {
                    'tag': 'hearingBundle',
                    'document': {
                      'document_url': 'http://dm-store-aat.service.core-compute-aat.internal/documents/9ec402f6-2685-4c07-b2cb-9804c4b446c0',
                      'document_filename': 'PA 62793 2024-González-remitted-hearing-bundle.pdf',
                      'document_binary_url': 'http://dm-store-aat.service.core-compute-aat.internal/documents/9ec402f6-2685-4c07-b2cb-9804c4b446c0/binary'
                    },
                    'description': '',
                    'dateUploaded': '2024-06-18'
                  }
                },
                {
                  'id': '2',
                  'value': {
                    'tag': 'caseSummary',
                    'document': {
                      'document_url': 'http://dm-store-aat.service.core-compute-aat.internal/documents/e6f5a697-474f-45d3-b47e-3f36295fafe9',
                      'document_filename': 'set-aside-makeapplication-decideftpaapplication-updatetribunaldecision-aat 1.pdf',
                      'document_binary_url': 'http://dm-store-aat.service.core-compute-aat.internal/documents/e6f5a697-474f-45d3-b47e-3f36295fafe9/binary'
                    },
                    'description': 'test',
                    'dateUploaded': '2024-06-11'
                  }
                },
                {
                  'id': '1',
                  'value': {
                    'tag': 'reheardHearingNotice',
                    'document': {
                      'document_url': 'http://dm-store-aat.service.core-compute-aat.internal/documents/130e0a7b-54e7-4f88-8355-bfe2d0fd452a',
                      'document_filename': 'PA 62793 2024-Gonzlez-hearing-notice.PDF',
                      'document_binary_url': 'http://dm-store-aat.service.core-compute-aat.internal/documents/130e0a7b-54e7-4f88-8355-bfe2d0fd452a/binary'
                    },
                    'suppliedBy': '',
                    'description': '',
                    'dateUploaded': '2024-06-11'
                  }
                }
              ]
            }
          }
        ]
      };

      const appeal: Partial<CcdCaseDetails> = {
        case_data: caseData as CaseData
      };
      it('should map docs to reheard hearing bundle documents', () => {
        const mappedAppeal = updateAppealService.mapCcdCaseToAppeal(appeal as CcdCaseDetails);
        expect(mappedAppeal.reheardHearingDocumentsCollection).to.be.length(2);
      });
    });

    describe('isHearingRoomNeeded', () => {
      const testData = [
        {
          value: 'Yes',
          expectation: true
        },
        {
          value: 'No',
          expectation: false
        }
      ];

      testData.forEach(({ value, expectation }) => {
        it(`mapped value should be ${expectation}`, () => {
          const caseData: Partial<CaseData> = {
            'isHearingRoomNeeded': value as 'Yes' | 'No'
          };

          const appeal: Partial<CcdCaseDetails> = {
            case_data: caseData as CaseData
          };
          const mappedAppeal = updateAppealService.mapCcdCaseToAppeal(appeal as CcdCaseDetails);
          expect(mappedAppeal.hearingRequirements.isHearingRoomNeeded).to.equal(expectation);
        });
      });
    });

    describe('isHearingLoopNeeded', () => {
      const testData = [
        {
          value: 'Yes',
          expectation: true
        },
        {
          value: 'No',
          expectation: false
        }
      ];

      testData.forEach(({ value, expectation }) => {
        it(`mapped value should be ${expectation}`, () => {
          const caseData: Partial<CaseData> = {
            'isHearingLoopNeeded': value as 'Yes' | 'No'
          };

          const appeal: Partial<CcdCaseDetails> = {
            case_data: caseData as CaseData
          };
          const mappedAppeal = updateAppealService.mapCcdCaseToAppeal(appeal as CcdCaseDetails);
          expect(mappedAppeal.hearingRequirements.isHearingLoopNeeded).to.equal(expectation);
        });
      });
    });

    describe('isDecisionAllowed', () => {
      it('isDecisionAllowed value should be mapped', () => {
        const caseData: Partial<CaseData> = {
          'isDecisionAllowed': 'Allowed'
        };

        const appeal: Partial<CcdCaseDetails> = {
          case_data: caseData as CaseData
        };
        const mappedAppeal = updateAppealService.mapCcdCaseToAppeal(appeal as CcdCaseDetails);
        expect(mappedAppeal.isDecisionAllowed).to.equal('Allowed');
      });

    });

    describe('mapToCCDDatesToAvoid', () => {
      const caseData: Partial<CaseData> = {
        'datesToAvoidYesNo': 'Yes',
        datesToAvoid: [{
          value: {
            dateToAvoid: '2024-10-30',
            dateToAvoidReason: 'Medical appointment'
          }
        }, {
          value: {
            dateToAvoid: '2024-11-05',
            dateToAvoidReason: 'Family event'
          }
        }]
      };

      const appeal: Partial<CcdCaseDetails> = {
        case_data: caseData as CaseData
      };

      it('should map dates to avoid correctly when dates are provided', () => {
        updateAppealService.mapCcdCaseToAppeal(appeal as CcdCaseDetails);

        expect(caseData.datesToAvoidYesNo).to.equal('Yes');
        expect(caseData.datesToAvoid).to.deep.equal([
          {
            value: {
              dateToAvoid: '2024-10-30',
              dateToAvoidReason: 'Medical appointment'
            }
          },
          {
            value: {
              dateToAvoid: '2024-11-05',
              dateToAvoidReason: 'Family event'
            }
          }
        ]);
      });
    });
  });

  describe('submitEventRefactored', () => {
    for (const event of Object.values(Events)) {
      it(`should submit event ${event.id} with ccd`, async () => {
        const appeal: Appeal = {
          ccdCaseId: caseId,
          appealStatus: 'appealStarted',
        } as Appeal;
        const userId = '12345';
        const userToken = 'userToken';
        sandbox.stub(ccdService, 'updateAppeal').resolves();
        updateAppealService = new UpdateAppealService(ccdService as CcdService, authenticationService, systemAuthenticationService, s2sService as S2SService, documentManagementService);
        sandbox.stub(updateAppealService, 'mapCcdCaseToAppeal').resolves();
        await updateAppealService.submitEventRefactored(event, appeal, userId, userToken);
        expect(ccdService.updateAppeal).to.be.calledWith(
          event,
          userId,
          {
            id: caseId,
            state: 'appealStarted',
            case_data: { journeyType: 'aip' }
          },
          {
            userToken: `Bearer ${userToken}`,
            serviceToken: sinon.match.string
          });
      });
    }
  });

  it('submitEventByCaseDetails', async () => {
    const event = Events.EDIT_APPEAL;
    const ccdCaseDetails: CcdCaseDetails = {
      id: caseId,
      state: 'appealStarted',
      case_data: {
        journeyType: 'aip'
      } as CaseData
    };
    const userId = '12345';
    const userToken = 'userToken';
    sandbox.stub(ccdService, 'updateAppeal').resolves();
    sandbox.stub(systemAuthenticationService, 'getCaseworkSystemToken').resolves(userToken);
    sandbox.stub(systemAuthenticationService, 'getCaseworkSystemUUID')
      .withArgs(userToken)
      .resolves(userId);
    updateAppealService = new UpdateAppealService(ccdService as CcdService, authenticationService, systemAuthenticationService, s2sService as S2SService, documentManagementService);
    await updateAppealService.submitEventByCaseDetails(event, ccdCaseDetails);
    expect(ccdService.updateAppeal).to.be.calledWith(
      event,
      userId,
      {
        id: caseId,
        state: 'appealStarted',
        case_data: { journeyType: 'aip' }
      },
      {
        userToken: `Bearer ${userToken}`,
        serviceToken
      });
  });

  it('validateMidEvent should validate for pageId', async () => {
    const event = Events.EDIT_APPEAL;
    const appeal: Appeal = {
      ccdCaseId: caseId,
      appealStatus: 'appealStarted',
    } as Appeal;
    const midEventData = {};
    const userId = '12345';
    const userToken = 'userToken';
    const pageId = 'pageId1';
    updateAppealService = new UpdateAppealService(ccdService as CcdService, authenticationService, systemAuthenticationService, s2sService as S2SService, documentManagementService);
    sandbox.stub(ccdService, 'validateMidEvent')
      .withArgs(
        sinon.match.any,
        pageId,
        userId,
        sinon.match.any)
      .resolves({ status: 200 });
    const errors = await updateAppealService.validateMidEvent(event, pageId, appeal, midEventData, userId, userToken);
    expect(ccdService.validateMidEvent).to.be.calledOnceWith(
      {
        case_reference: caseId,
        data: {},
        event_data: {},
        event: event,
        ignore_warning: false
      }, pageId, userId,
      {
        userToken: `Bearer ${userToken}`,
        serviceToken
      });
    expect(errors).to.have.lengthOf(0);
  });

  it('validateMidEvent should return error list of errors', async () => {
    const event = Events.EDIT_APPEAL;
    const appeal: Appeal = {
      ccdCaseId: caseId,
      appealStatus: 'appealStarted',
    } as Appeal;
    const midEventData = {};
    const userId = '12345';
    const userToken = 'userToken';
    const pageId = 'pageId1';
    updateAppealService = new UpdateAppealService(ccdService as CcdService, authenticationService, systemAuthenticationService, s2sService as S2SService, documentManagementService);
    const error1 = 'error 1';
    const error2 = 'error 2';
    sandbox.stub(ccdService, 'validateMidEvent')
      .withArgs(
        sinon.match.any,
        sinon.match.string,
        userId,
        sinon.match.any)
      .resolves({ status: 422, callbackErrors: [error1, error2] });
    const errors = await updateAppealService.validateMidEvent(event, pageId, appeal, midEventData, userId, userToken);
    expect(ccdService.validateMidEvent).to.be.calledOnceWith(
      {
        case_reference: caseId,
        data: {},
        event_data: {},
        event: event,
        ignore_warning: false
      }, pageId, userId,
      {
        userToken: `Bearer ${userToken}`,
        serviceToken
      });
    expect(errors).to.have.lengthOf(2);
    expect(errors.includes(error1)).to.equal(true);
    expect(errors.includes(error2)).to.equal(true);
  });

  describe('mapToCCDCaseNlrDetails', () => {
    let appeal;
    let caseData;
    beforeEach(() => {
      appeal = {};
      caseData = {};
    });
    it('if no appeal nlr details then do nothing', () => {
      updateAppealService.mapToCCDCaseNlrDetails(appeal, caseData);
      expect(caseData).to.deep.equal({});
    });

    it('if appeal full nlr details then map full', () => {
      appeal['nlrDetails'] = {
        givenNames: 'givenNames',
        familyName: 'familyName',
        emailAddress: 'emailAddress',
        phoneNumber: 'phoneNumber',
        idamId: 'idamId',
        addressUk: {
          line1: 'line1',
          line2: 'line2',
          city: 'city',
          postcode: 'postcode',
          county: 'county'
        },
      };
      appeal.application = {
        isSponsorSameAsNlr: 'Yes',
      };
      updateAppealService.mapToCCDCaseNlrDetails(appeal, caseData);
      expect(caseData).to.deep.equal({
        shouldInviteNlrToIdam: 'Yes',
        nlrDetails: {
          givenNames: 'givenNames',
          familyName: 'familyName',
          emailAddress: 'emailAddress',
          phoneNumber: 'phoneNumber',
          idamId: 'idamId',
          sameAsSponsor: 'Yes',
          addressUk: {
            AddressLine1: 'line1',
            AddressLine2: 'line2',
            PostTown: 'city',
            County: 'county',
            PostCode: 'postcode',
            Country: 'United Kingdom'
          }
        }
      });
    });

    it('if appeal full nlr details then map full sponsor not same', () => {
      appeal['nlrDetails'] = {
        givenNames: 'givenNames',
        familyName: 'familyName',
        emailAddress: 'emailAddress',
        phoneNumber: 'phoneNumber',
        idamId: 'idamId',
        address: 'some address'
      };
      appeal.application = {
        isSponsorSameAsNlr: 'No',
      };
      updateAppealService.mapToCCDCaseNlrDetails(appeal, caseData);
      expect(caseData).to.deep.equal({
        shouldInviteNlrToIdam: 'Yes',
        nlrDetails: {
          givenNames: 'givenNames',
          familyName: 'familyName',
          emailAddress: 'emailAddress',
          phoneNumber: 'phoneNumber',
          sameAsSponsor: 'No',
          idamId: 'idamId',
          address: 'some address'
        }
      });
    });

    it('if appeal partial nlr details then map partial', () => {
      appeal['nlrDetails'] = {
        emailAddress: 'emailAddress',
        phoneNumber: 'phoneNumber',
        addressUk: {},
      };
      appeal.application = {
        isSponsorSameAsNlr: 'Yes',
      };
      updateAppealService.mapToCCDCaseNlrDetails(appeal, caseData);
      expect(caseData).to.deep.equal({
        shouldInviteNlrToIdam: 'Yes',
        nlrDetails: {
          emailAddress: 'emailAddress',
          phoneNumber: 'phoneNumber',
          sameAsSponsor: 'Yes',
          addressUk: {
            AddressLine1: null,
            AddressLine2: null,
            PostTown: null,
            County: null,
            PostCode: null,
            Country: 'United Kingdom'
          }
        }
      });
    });
  });

  describe('mapCcdNlrRequirementsToAppeal', () => {
    let hearingRequirements;
    let caseData;
    beforeEach(() => {
      hearingRequirements = {};
      caseData = {};
    });
    it('if nlr reqs then do nothing', () => {
      hearingRequirements = updateAppealService.mapCcdNlrRequirementsToAppeal(caseData, hearingRequirements);
      expect(hearingRequirements).to.deep.equal({});
    });

    it('if hasNonLegalRep is No then do nothing ', () => {
      caseData.hasNonLegalRep = 'No';
      hearingRequirements = updateAppealService.mapCcdNlrRequirementsToAppeal(caseData, hearingRequirements);
      expect(hearingRequirements).to.deep.equal({});
    });

    it('if hasNonLegalRep is Yes but other fields null then do nothing ', () => {
      caseData.hasNonLegalRep = 'Yes';
      hearingRequirements = updateAppealService.mapCcdNlrRequirementsToAppeal(caseData, hearingRequirements);
      expect(hearingRequirements).to.deep.equal({});
    });

    it('if hasNonLegalRep is Yes but other fields non null then map ', () => {
      caseData.hasNonLegalRep = 'Yes';
      caseData.nlrAttendingOutsideUk = 'nlrAttendingOutsideUk';
      caseData.nlrAttending = 'nlrAttending';
      caseData.nlrNeedsHearingLoop = 'nlrNeedsHearingLoop';
      caseData.nlrNeedsStepFreeAccess = 'nlrNeedsStepFreeAccess';
      caseData.isNlrInterpreterRequired = 'isNlrInterpreterRequired';
      caseData.nlrInterpreterLanguageCategory = 'nlrInterpreterLanguageCategory';
      caseData.nlrInterpreterSpokenLanguage = 'nlrInterpreterSpokenLanguage';
      caseData.nlrInterpreterSignLanguage = 'nlrInterpreterSignLanguage';
      expect(hearingRequirements.nlrAttendingOutsideUk).to.be.undefined;
      expect(hearingRequirements.nlrAttendingOutsideUk || 'none').to.equal('none');
      expect(hearingRequirements.nlrAttending).to.be.undefined;
      expect(hearingRequirements.nlrAttending || 'none').to.equal('none');
      expect(hearingRequirements.nlrNeedsHearingLoop).to.be.undefined;
      expect(hearingRequirements.nlrNeedsHearingLoop || 'none').to.equal('none');
      expect(hearingRequirements.nlrNeedsStepFreeAccess).to.be.undefined;
      expect(hearingRequirements.nlrNeedsStepFreeAccess || 'none').to.equal('none');
      expect(hearingRequirements.isNlrInterpreterRequired).to.be.undefined;
      expect(hearingRequirements.isNlrInterpreterRequired || 'none').to.equal('none');
      expect(hearingRequirements.nlrInterpreterLanguageCategory).to.be.undefined;
      expect(hearingRequirements.nlrInterpreterLanguageCategory || 'none').to.equal('none');
      expect(hearingRequirements.nlrInterpreterSpokenLanguage).to.be.undefined;
      expect(hearingRequirements.nlrInterpreterSpokenLanguage || 'none').to.equal('none');
      expect(hearingRequirements.nlrInterpreterSignLanguage).to.be.undefined;
      expect(hearingRequirements.nlrInterpreterSignLanguage || 'none').to.equal('none');
      hearingRequirements = updateAppealService.mapCcdNlrRequirementsToAppeal(caseData, hearingRequirements);
      expect(hearingRequirements.nlrAttendingOutsideUk).to.equal('nlrAttendingOutsideUk');
      expect(hearingRequirements.nlrAttending).to.equal('nlrAttending');
      expect(hearingRequirements.nlrNeedsHearingLoop).to.equal('nlrNeedsHearingLoop');
      expect(hearingRequirements.nlrNeedsStepFreeAccess).to.equal('nlrNeedsStepFreeAccess');
      expect(hearingRequirements.isNlrInterpreterRequired).to.equal('isNlrInterpreterRequired');
      expect(hearingRequirements.nlrInterpreterLanguageCategory).to.equal('nlrInterpreterLanguageCategory');
      expect(hearingRequirements.nlrInterpreterSpokenLanguage).to.equal('nlrInterpreterSpokenLanguage');
      expect(hearingRequirements.nlrInterpreterSignLanguage).to.equal('nlrInterpreterSignLanguage');
    });
  });

  describe('mapToCCDNlrRequirements', () => {
    let appeal;
    let caseData;
    beforeEach(() => {
      appeal = { application: {}, hearingRequirements: {} };
      caseData = {};
    });
    it('if nlr reqs then do nothing', () => {
      updateAppealService.mapToCCDNlrRequirements(appeal, caseData);
      expect(caseData).to.deep.equal({});
    });

    it('if hasNonLegalRep is No then do nothing ', () => {
      appeal.application.hasNonLegalRep = 'No';
      updateAppealService.mapToCCDNlrRequirements(appeal, caseData);
      expect(caseData).to.deep.equal({});
    });

    it('if hasNonLegalRep is Yes but other fields null then do nothing ', () => {
      appeal.application.hasNonLegalRep = 'No';
      updateAppealService.mapToCCDNlrRequirements(appeal, caseData);
      expect(caseData).to.deep.equal({});
    });

    it('if hasNonLegalRep is Yes but other fields non null then map ', () => {
      appeal.application.hasNonLegalRep = 'Yes';
      appeal.hearingRequirements.nlrAttendingOutsideUk = 'nlrAttendingOutsideUk';
      appeal.hearingRequirements.nlrAttending = 'nlrAttending';
      appeal.hearingRequirements.nlrNeedsStepFreeAccess = 'nlrNeedsStepFreeAccess';
      appeal.hearingRequirements.nlrNeedsHearingLoop = 'nlrNeedsHearingLoop';
      appeal.hearingRequirements.isNlrInterpreterRequired = 'isNlrInterpreterRequired';
      appeal.hearingRequirements.nlrInterpreterLanguageCategory = 'nlrInterpreterLanguageCategory';
      appeal.hearingRequirements.nlrInterpreterSpokenLanguage = 'nlrInterpreterSpokenLanguage';
      appeal.hearingRequirements.nlrInterpreterSignLanguage = 'nlrInterpreterSignLanguage';
      expect(caseData.nlrAttendingOutsideUk).to.be.undefined;
      expect(caseData.nlrAttendingOutsideUk || 'none').to.equal('none');
      expect(caseData.nlrAttending).to.be.undefined;
      expect(caseData.nlrAttending || 'none').to.equal('none');
      expect(caseData.nlrNeedsStepFreeAccess).to.be.undefined;
      expect(caseData.nlrNeedsStepFreeAccess || 'none').to.equal('none');
      expect(caseData.nlrNeedsHearingLoop).to.be.undefined;
      expect(caseData.nlrNeedsHearingLoop || 'none').to.equal('none');
      expect(caseData.isNlrInterpreterRequired).to.be.undefined;
      expect(caseData.isNlrInterpreterRequired || 'none').to.equal('none');
      expect(caseData.nlrInterpreterLanguageCategory).to.be.undefined;
      expect(caseData.nlrInterpreterLanguageCategory || 'none').to.equal('none');
      expect(caseData.nlrInterpreterSpokenLanguage).to.be.undefined;
      expect(caseData.nlrInterpreterSpokenLanguage || 'none').to.equal('none');
      expect(caseData.nlrInterpreterSignLanguage).to.be.undefined;
      expect(caseData.nlrInterpreterSignLanguage || 'none').to.equal('none');
      updateAppealService.mapToCCDNlrRequirements(appeal, caseData);
      expect(caseData.nlrAttendingOutsideUk).to.equal('nlrAttendingOutsideUk');
      expect(caseData.nlrAttending).to.equal('nlrAttending');
      expect(caseData.nlrNeedsStepFreeAccess).to.equal('nlrNeedsStepFreeAccess');
      expect(caseData.nlrNeedsHearingLoop).to.equal('nlrNeedsHearingLoop');
      expect(caseData.isNlrInterpreterRequired).to.equal('isNlrInterpreterRequired');
      expect(caseData.nlrInterpreterLanguageCategory).to.equal('nlrInterpreterLanguageCategory');
      expect(caseData.nlrInterpreterSpokenLanguage).to.equal('nlrInterpreterSpokenLanguage');
      expect(caseData.nlrInterpreterSignLanguage).to.equal('nlrInterpreterSignLanguage');
    });
  });

  describe('validateMidEvent', () => {
    it('validateMidEvent should validate', async () => {
      const event = Events.EDIT_APPEAL;
      const appeal: Appeal = {
        ccdCaseId: caseId,
        appealStatus: 'appealStarted',
      } as Appeal;
      const midEventData = {};
      const userId = '12345';
      const userToken = 'userToken';
      const pageId = 'pageId1';
      updateAppealService = new UpdateAppealService(ccdService as CcdService, authenticationService, systemAuthenticationService, s2sService as S2SService, documentManagementService);
      sandbox.stub(ccdService, 'validateMidEvent')
        .withArgs(
          sinon.match.any,
          pageId,
          userId,
          sinon.match.any)
        .resolves({ status: 200, data: {} });
      const errors = await updateAppealService.validateMidEvent(event, pageId, appeal, midEventData, userId, userToken);
      expect(ccdService.validateMidEvent).to.be.calledOnceWith(
        {
          case_reference: caseId,
          data: {},
          event_data: {},
          event: event,
          ignore_warning: false
        }, pageId, userId,
        {
          userToken: `Bearer ${userToken}`,
          serviceToken
        });
      expect(errors).to.have.lengthOf(0);
    });

    it('validateMidEvent should return list of errors', async () => {
      const event = Events.EDIT_APPEAL;
      const appeal: Appeal = {
        ccdCaseId: caseId,
        appealStatus: 'appealStarted',
      } as Appeal;
      const midEventData = {};
      const userId = '12345';
      const userToken = 'userToken';
      const pageId = 'pageId1';
      updateAppealService = new UpdateAppealService(ccdService as CcdService, authenticationService, systemAuthenticationService, s2sService as S2SService, documentManagementService);
      const error1 = 'error 1';
      const error2 = 'error 2';
      sandbox.stub(ccdService, 'validateMidEvent')
        .withArgs(
          sinon.match.any,
          sinon.match.string,
          userId,
          sinon.match.any)
        .resolves({ status: 422, data: { callbackErrors: [error1, error2] } });
      const errors = await updateAppealService.validateMidEvent(event, pageId, appeal, midEventData, userId, userToken);
      expect(ccdService.validateMidEvent).to.be.calledOnceWith(
        {
          case_reference: caseId,
          data: {},
          event_data: {},
          event: event,
          ignore_warning: false
        }, pageId, userId,
        {
          userToken: `Bearer ${userToken}`,
          serviceToken
        });
      expect(errors).to.have.lengthOf(2);
      expect(errors.includes(error1)).to.equal(true);
      expect(errors.includes(error2)).to.equal(true);
    });

    it('validateMidEvent should return list of errors', async () => {
      const event = Events.EDIT_APPEAL;
      const appeal: Appeal = {
        ccdCaseId: caseId,
        appealStatus: 'appealStarted',
      } as Appeal;
      const midEventData = {};
      const userId = '12345';
      const userToken = 'userToken';
      const pageId = 'pageId1';
      updateAppealService = new UpdateAppealService(ccdService as CcdService, authenticationService, systemAuthenticationService, s2sService as S2SService, documentManagementService);
      sandbox.stub(ccdService, 'validateMidEvent')
        .withArgs(
          sinon.match.any,
          sinon.match.string,
          userId,
          sinon.match.any)
        .resolves({ status: 401, data: { callbackErrors: ['error'] } });
      const errors = await updateAppealService.validateMidEvent(event, pageId, appeal, midEventData, userId, userToken);
      expect(ccdService.validateMidEvent).to.be.calledOnceWith(
        {
          case_reference: caseId,
          data: {},
          event_data: {},
          event: event,
          ignore_warning: false
        }, pageId, userId,
        {
          userToken: `Bearer ${userToken}`,
          serviceToken
        });
      expect(errors).to.have.lengthOf(1);
      expect(errors.includes('There is a problem')).to.equal(true);
    });
  });

  describe('submitEventToCcd', () => {
    let appeal: Appeal;
    beforeEach(() => {
      appeal = {
        appealStatus: 'appealStarted',
        application: {
          appellantInUk: 'undefined',
          homeOfficeRefNumber: 'newRef',
          outsideUkWhenApplicationMade: 'No',
          hasSponsor: 'No',
          sponsorGivenNames: 'ABC XYZ',
          sponsorFamilyName: 'ABC XYZ',
          sponsorNameForDisplay: 'ABC XYZ',
          sponsorAuthorisation: 'ABC XYZ',
          gwfReferenceNumber: '',
          appealType: 'appealType',
          dateLetterSent: {
            year: '2019',
            month: '12',
            day: '11'
          },
          dateClientLeaveUk: {
            year: '2019',
            month: '12',
            day: '15'
          },
          decisionLetterReceivedDate: {
            year: '2019',
            month: '12',
            day: '11'
          },
          isAppealLate: true,
          lateAppeal: {
            reason: 'a reason',
            evidence: {
              name: 'somefile.png',
              fileId: '00000000-0000-0000-0000-000000000000',
              dateUploaded: '2020-01-01',
              'description': 'Some evidence 1',
              'tag': 'additionalEvidence'
            }
          },
          personalDetails: {
            givenNames: 'givenNames',
            familyName: 'familyName',
            dob: {
              year: '1980',
              month: '1',
              day: '2'
            },
            nationality: 'nationality',
            address: {
              line1: '60 Beautiful Street',
              line2: 'Flat 2',
              city: 'London',
              postcode: 'W1W 7RT',
              county: 'London'
            }
          },
          contactDetails: {
            email: 'email@example.net',
            wantsEmail: true,
            phone: '07123456789',
            wantsSms: false
          },
          addressLookup: {},
          remissionOption: 'test',
          asylumSupportRefNumber: 'test',
          feeSupportPersisted: true,
          helpWithFeesOption: 'test',
          helpWithFeesRefNumber: 'HWF-123',
          localAuthorityLetters: [{
            name: 'somefile.png',
            fileId: '00000000-0000-0000-0000-000000000000',
            dateUploaded: '2020-01-01',
            'description': 'Some evidence 1',
            'tag': 'additionalEvidence'
          }],
          lateRemissionOption: 'test',
          lateAsylumSupportRefNumber: 'test',
          lateHelpWithFeesOption: 'test',
          lateHelpWithFeesRefNumber: 'HWF-123',
          lateLocalAuthorityLetters: [{
            name: 'somefile.png',
            fileId: '00000000-0000-0000-0000-000000000000',
            dateUploaded: '2020-01-01',
            'description': 'Some evidence 1',
            'tag': 'additionalEvidence'
          }],
          remissionDecision: 'approved',
          deportationOrderOptions: 'Yes'
        } as AppealApplication,
        reasonsForAppeal: {
          applicationReason: 'I\'ve decided to appeal because ...',
          uploadDate: '2020-01-02',
          evidences: [
            {
              fileId: '00000000-0000-0000-0000-000000000001',
              name: 'File1.png',
              dateUploaded: '2020-01-01',
              description: 'Some evidence 1'
            },
            {
              fileId: '00000000-0000-0000-0000-000000000002',
              name: 'File2.png',
              dateUploaded: '2020-02-02',
              description: 'Some evidence 2'
            }
          ] as Evidence[]
        },
        documentMap: [
          {
            id: '00000000-0000-0000-0000-000000000000',
            url: 'http://dm-store:4506/documents/00000000-0000-0000-0000-000000000000'
          },
          {
            id: '00000000-0000-0000-0000-000000000001',
            url: 'http://dm-store:4506/documents/00000000-0000-0000-0000-000000000001'
          },
          {
            id: '00000000-0000-0000-0000-000000000002',
            url: 'http://dm-store:4506/documents/00000000-0000-0000-0000-000000000002'
          }
        ],
        askForMoreTime: {
          reason: 'ask for more time reason',
          evidence: []
        }
      } as Appeal;
    });

    it('submitEventToCcd should updateAppeal and return errors if true', async () => {
      const event = Events.SUBMIT_APPEAL;
      const userId = '12345';
      const mockResponse: CcdCaseDetails = {
        id: '1',
        state: 'state',
        status: 200,
        callbackErrors: ['someString']
      } as CcdCaseDetails;
      updateAppealService = new UpdateAppealService(ccdService as CcdService, authenticationService, systemAuthenticationService, s2sService as S2SService, documentManagementService);
      sandbox.stub(ccdService, 'updateAppeal').resolves(mockResponse);
      const caseDetails = await updateAppealService.submitEventToCcd(event, appeal, userId, 'userToken');
      expect(ccdService.updateAppeal).to.be.calledOnceWith(event, userId, sinon.match.any, sinon.match.any);
      expect(caseDetails.callbackErrors.length).to.equal(1);
    });

    it('submitEventToCcd should updateAppeal and not return errors if false', async () => {
      const event = Events.SUBMIT_APPEAL;
      const userId = '12345';
      const mockResponse: CcdCaseDetails = {
        id: '1',
        state: 'state'
      } as CcdCaseDetails;
      updateAppealService = new UpdateAppealService(ccdService as CcdService, authenticationService, systemAuthenticationService, s2sService as S2SService, documentManagementService);
      sandbox.stub(ccdService, 'updateAppeal').resolves(mockResponse);
      const caseDetails = await updateAppealService.submitEventToCcd(event, appeal, userId, 'userToken');
      expect(ccdService.updateAppeal).to.be.calledOnceWith(event, userId, sinon.match.any, sinon.match.any);
      expect(caseDetails.callbackErrors).to.equal(undefined);
    });
  });
});
