import { Request, Response } from 'express';
import { SinonStub } from 'sinon';
import {
  checkAppealEnded,
  checkEnableProvideMoreEvidenceSection,
  endedStates,
  getAppealRefNumber,
  getAppellantName,
  getApplicationOverview,
  getHearingDetails, getLoadCase, hasNewMessage,
  isAppealInProgress,
  isPostDecisionState,
  setupApplicationOverviewController,
  showAppealRequestSection,
  showAppealRequestSectionInAppealEndedStatus,
  showFtpaApplicationLink,
  showHearingRequestSection
} from '../../../app/controllers/application-overview';
import { ErrorCode } from '../../../app/controllers/cases-list';
import { FEATURE_FLAGS } from '../../../app/data/constants';
import { States } from '../../../app/data/states';
import { paths } from '../../../app/paths';
import { AuthenticationService } from '../../../app/service/authentication-service';
import { CcdService } from '../../../app/service/ccd-service';
import LaunchDarklyService from '../../../app/service/launchDarkly-service';
import UpdateAppealService from '../../../app/service/update-appeal-service';
import Logger from '../../../app/utils/logger';
import i18n from '../../../locale/en.json';
import { expect, setActiveNlr, sinon } from '../../utils/testUtils';
import { expectedMultipleEventsData } from '../mockData/events/expectations';
import Partial = Express.Partial;

const express = require('express');

describe('Confirmation Page Controller', () => {
  let sandbox: sinon.SinonSandbox;
  let req: Partial<Request>;
  let res: Partial<Response>;
  let resRenderStub: SinonStub;
  let next: sinon.SinonStub;
  const headers = {};
  let mockAuthenticationService: Partial<AuthenticationService>;
  let mockCcdService: Partial<CcdService>;
  let updateAppealService: Partial<UpdateAppealService>;
  const nonEndedStates: string[] = Object.values(States)
    .filter(s => !endedStates.includes(s.id))
    .map(s => s.id);
  const logger: Logger = new Logger();
  const expectedNextStep = {
    descriptionParagraphs: [
      'You need to answer a few questions about yourself and your appeal to get started.',
      'You will need to have your Home Office decision letter with you to answer some questions.'
    ],
    info: null,
    cta: { url: '/about-appeal' },
    allowedAskForMoreTime: false,
    deadline: null
  };

  const expectedHistory = {
    appealArgumentSection: [{
      'date': '27 February 2020',
      'dateObject': new Date('2020-02-27T16:46:50.355Z'),
      'text': 'You told us why you think the Home Office decision to refuse your claim is wrong.',
      'links': [
        {
          'title': 'What you sent',
          'text': 'Why you think the Home Office is wrong',
          'href': '{{ paths.common.reasonsForAppealViewer }}'
        }, {
          'title': 'Useful documents',
          'text': 'Home Office documents about your case',
          'href': '{{ paths.common.homeOfficeDocumentsViewer }}'
        }, {
          'title': 'Helpful information',
          'text': 'Understanding your Home Office documents',
          'href': '{{ paths.common.homeOfficeDocuments }}'
        }]
    }
    ],
    appealDetailsSection: [{
      'date': '27 February 2020',
      'dateObject': new Date('2020-02-27T14:18:54.605Z'),
      'text': 'You sent your appeal details to the Tribunal.',
      'links': [
        {
          'title': 'What you sent',
          'text': 'Your appeal details',
          'href': '{{ paths.common.appealDetailsViewer }}'
        }, {
          'title': 'Helpful information',
          'text': 'What is a Tribunal Caseworker?',
          'href': '{{ paths.common.tribunalCaseworker }}'
        }]
    }]
  };

  beforeEach(() => {
    sandbox = sinon.createSandbox();
    resRenderStub = sandbox.stub();
    mockAuthenticationService = {
      getSecurityHeaders: sandbox.stub().returns(headers)
    } as Partial<AuthenticationService>;
    mockCcdService = {
      getCaseHistory: sandbox.stub().returns(expectedMultipleEventsData)
    } as Partial<CcdService>;

    updateAppealService = {
      getAuthenticationService: sandbox.stub().returns(mockAuthenticationService),
      getCcdService: sandbox.stub().returns(mockCcdService)
    };
    req = {
      session: {
        appeal: {
          application: {
            contactDetails: {},
            personalDetails: {}
          }
        }
      } as Partial<Appeal>,
      cookies: {},
      query: {},
      idam: {
        userDetails: {} as Partial<IdamDetails>
      },
      app: {
        locals: {
          logger
        }
      } as any
    } as Partial<Request>;

    res = {
      render: resRenderStub,
      send: sandbox.stub(),
      redirect: sinon.spy()
    } as Partial<Response>;

    sandbox.stub(LaunchDarklyService.prototype, 'getVariation')
      .withArgs(req as Request, FEATURE_FLAGS.DLRM_REFUND_FEATURE_FLAG, false).resolves(true);

    next = sandbox.stub();
  });

  afterEach(() => {
    sandbox.restore();
  });

  it('should setup the routes', () => {
    const routerGetStub: sinon.SinonStub = sandbox.stub(express.Router, 'get');
    setupApplicationOverviewController(updateAppealService as UpdateAppealService);
    expect(routerGetStub.calledWith(paths.common.overview)).to.equal(true);
  });

  it('getApplicationOverview should render application-overview.njk with options and IDAM name#2', async () => {
    req.idam = {
      userDetails: {
        uid: 'anId',
        name: 'Alex Developer',
        given_name: 'Alex',
        family_name: 'Developer',
        sub: 'email@test.com'
      }
    };
    req.session.appeal.appealStatus = 'appealStarted';
    req.session.appeal.appealReferenceNumber = 'DRAFT';

    await getApplicationOverview(updateAppealService as UpdateAppealService)(req as Request, res as Response, next);

    const expectedStages = [{
      title: 'Your appeal<br/> details',
      ariaLabel: 'Your appeal details stage',
      active: true,
      completed: false
    }, {
      title: 'Your appeal<br/> argument',
      ariaLabel: 'Your appeal argument stage',
      active: false,
      completed: false
    }, {
      title: 'Your hearing<br/> details',
      ariaLabel: 'Your hearing details stage',
      active: false,
      completed: false
    }, {
      title: 'Your appeal<br/> decision',
      ariaLabel: 'Your appeal decision stage',
      active: false,
      completed: false
    }];

    expect(resRenderStub.calledOnce).to.equal(true);
    expectRenderedCalledOnceWithArgs(resRenderStub, 'application-overview.njk', {
      name: 'Alex Developer',
      appealRefNumber: null,
      applicationNextStep: expectedNextStep,
      history: expectedHistory,
      stages: expectedStages,
      saved: false,
      ended: false,
      transferredToUt: false,
      askForMoreTimeInFlight: false,
      askForMoreTime: false,
      saveAndAskForMoreTime: false,
      provideMoreEvidenceSection: false,
      showAppealRequests: false,
      showAppealRequestsInAppealEndedStatus: false,
      hasNewMessage: false,
      showHearingRequests: false,
      showPayLaterLink: false,
      hearingDetails: null,
      showChangeRepresentation: false,
      showFtpaApplicationLink: false,
      showAskForFeeRemission: false,
      showAskForSomethingInEndedState: false,
      showNonLegalRep: false,
      showQueryManagement: false,
      isNonLegalRep: false,
      hasNonLegalRep: false,
      isPostDecisionState: false,
      previousPage: paths.common.casesList,
      updateNlrPath: paths.nonLegalRep.updateName,
      addNonLegalRepPath: paths.nonLegalRep.addNonLegalRep,
      previousPageText: i18n.components.back.backToCasesList
    });
  });

  it('getApplicationOverview should render application-overview.njk with isPostDecisionState and hasSponsor', async () => {
    req.idam = {
      userDetails: {
        uid: 'anId',
        name: 'Alex Developer',
        given_name: 'Alex',
        family_name: 'Developer',
        sub: 'email@test.com'
      }
    };
    req.session.appeal.appealStatus = 'decided';
    req.session.appeal.isDecisionAllowed = 'allowed';
    req.session.appeal.appealReferenceNumber = 'PA/12345/2025';
    req.session.appeal.finalDecisionAndReasonsDocuments = [
      {
        fileId: '976fa409-4aab-40a4-a3f9-0c918f7293c8',
        name: 'DC 50016 2024-test 1650 27022024-Decision-and-reasons-Cover-letter-FINAL.pdf',
        id: '1',
        tag: 'finalDecisionAndReasonsPdf',
        dateUploaded: '2024-02-28'
      }
    ];
    req.session.appeal.application.hasSponsor = 'Yes';

    await getApplicationOverview(updateAppealService as UpdateAppealService)(req as Request, res as Response, next);

    const expectedStages = [{
      title: 'Your appeal<br/> details',
      ariaLabel: 'Your appeal details stage',
      active: false,
      completed: true
    }, {
      title: 'Your appeal<br/> argument',
      ariaLabel: 'Your appeal argument stage',
      active: false,
      completed: true
    }, {
      title: 'Your hearing<br/> details',
      ariaLabel: 'Your hearing details stage',
      active: false,
      completed: true
    }, {
      title: 'Your appeal<br/> decision',
      ariaLabel: 'Your appeal decision stage',
      active: false,
      completed: true
    }];

    const appNextStep = {
      decision: 'allowed',
      descriptionParagraphs: [
        'A judge has <b> {{ applicationNextStep.decision }} </b> your appeal. <br>',
        '<p>The Decision and Reasons document includes the reasons the judge made this decision. You should read it carefully.</p><br> <a href={{ paths.common.decisionAndReasonsViewer }}>Read the Decision and Reasons document</a>'
      ],
      info: {
        title: 'Appeal Information',
        text: 'If you disagree with this decision, you have until <span class="govuk-!-font-weight-bold">{{ applicationNextStep.deadline }}</span> to apply for permission to appeal to the Upper Tribunal.',
        url: '<a href="{{ paths.ftpa.ftpaApplication }}">Apply for permission to appeal to the Upper Tribunal</a>'
      },
      cta: {},
      allowedAskForMoreTime: false,
      deadline: '13 March 2024'
    };

    expect(resRenderStub.calledOnce).to.equal(true);
    expectRenderedCalledOnceWithArgs(resRenderStub, 'application-overview.njk', {
      name: 'Alex Developer',
      appealRefNumber: 'PA/12345/2025',
      applicationNextStep: appNextStep,
      history: expectedHistory,
      stages: expectedStages,
      saved: false,
      ended: false,
      transferredToUt: false,
      askForMoreTimeInFlight: false,
      askForMoreTime: false,
      saveAndAskForMoreTime: false,
      provideMoreEvidenceSection: true,
      showAppealRequests: true,
      showAppealRequestsInAppealEndedStatus: false,
      hasNewMessage: false,
      showHearingRequests: false,
      showQueryManagement: true,
      showPayLaterLink: false,
      hearingDetails: null,
      showChangeRepresentation: true,
      showFtpaApplicationLink: false,
      showAskForFeeRemission: false,
      showNonLegalRep: true,
      isNonLegalRep: false,
      hasNonLegalRep: false,
      showAskForSomethingInEndedState: false,
      isPostDecisionState: true,
      previousPage: paths.common.casesList,
      updateNlrPath: paths.nonLegalRep.updateIsSamePerson,
      addNonLegalRepPath: paths.nonLegalRep.addNonLegalRep,
      previousPageText: i18n.components.back.backToCasesList
    });
  });

  it('getApplicationOverview should enable paymentLink in decided with ftpa enabled', async () => {
    req.idam = {
      userDetails: {
        uid: 'anId',
        name: 'Alex Developer',
        given_name: 'Alex',
        family_name: 'Developer',
        sub: 'email@test.com'
      }
    };
    req.session.appeal.appealStatus = 'decided';
    req.session.appeal.isDecisionAllowed = 'allowed';
    req.session.appeal.appealReferenceNumber = 'PA/12345/2025';
    req.session.appeal.application.appealType = 'protection';
    req.session.appeal.paAppealTypeAipPaymentOption = 'payLater';
    req.session.appeal.finalDecisionAndReasonsDocuments = [
      {
        fileId: '976fa409-4aab-40a4-a3f9-0c918f7293c8',
        name: 'DC 50016 2024-test 1650 27022024-Decision-and-reasons-Cover-letter-FINAL.pdf',
        id: '1',
        tag: 'finalDecisionAndReasonsPdf',
        dateUploaded: '2024-02-28'
      }
    ];

    await getApplicationOverview(updateAppealService as UpdateAppealService)(req as Request, res as Response, next);

    const expectedStages = [{
      title: 'Your appeal<br/> details',
      ariaLabel: 'Your appeal details stage',
      active: false,
      completed: true
    }, {
      title: 'Your appeal<br/> argument',
      ariaLabel: 'Your appeal argument stage',
      active: false,
      completed: true
    }, {
      title: 'Your hearing<br/> details',
      ariaLabel: 'Your hearing details stage',
      active: false,
      completed: true
    }, {
      title: 'Your appeal<br/> decision',
      ariaLabel: 'Your appeal decision stage',
      active: false,
      completed: true
    }];

    const appNextStep = {
      decision: 'allowed',
      descriptionParagraphs: [
        'A judge has <b> {{ applicationNextStep.decision }} </b> your appeal. <br>',
        '<p>The Decision and Reasons document includes the reasons the judge made this decision. You should read it carefully.</p><br> <a href={{ paths.common.decisionAndReasonsViewer }}>Read the Decision and Reasons document</a>'
      ],
      info: {
        title: 'Appeal Information',
        text: 'If you disagree with this decision, you have until <span class="govuk-!-font-weight-bold">{{ applicationNextStep.deadline }}</span> to apply for permission to appeal to the Upper Tribunal.',
        url: '<a href="{{ paths.ftpa.ftpaApplication }}">Apply for permission to appeal to the Upper Tribunal</a>'
      },
      cta: {},
      allowedAskForMoreTime: false,
      deadline: '13 March 2024'
    };

    expect(resRenderStub.calledOnce).to.equal(true);
    expectRenderedCalledOnceWithArgs(resRenderStub, 'application-overview.njk', {
      name: 'Alex Developer',
      appealRefNumber: 'PA/12345/2025',
      applicationNextStep: appNextStep,
      history: expectedHistory,
      stages: expectedStages,
      saved: false,
      ended: false,
      transferredToUt: false,
      askForMoreTimeInFlight: false,
      askForMoreTime: false,
      saveAndAskForMoreTime: false,
      provideMoreEvidenceSection: true,
      showQueryManagement: true,
      showAppealRequests: true,
      showAppealRequestsInAppealEndedStatus: false,
      hasNewMessage: false,
      showHearingRequests: false,
      showPayLaterLink: false,
      hearingDetails: null,
      showChangeRepresentation: true,
      showNonLegalRep: true,
      isNonLegalRep: false,
      hasNonLegalRep: false,
      showFtpaApplicationLink: false,
      showAskForFeeRemission: true,
      showAskForSomethingInEndedState: false,
      isPostDecisionState: true,
      previousPage: paths.common.casesList,
      updateNlrPath: paths.nonLegalRep.updateName,
      addNonLegalRepPath: paths.nonLegalRep.addNonLegalRep,
      previousPageText: i18n.components.back.backToCasesList
    });
  });

  it('getApplicationOverview should pass isNonLegalRep if set in session', async () => {
    req.session.isNonLegalRep = true;
    await getApplicationOverview(updateAppealService as UpdateAppealService)(req as Request, res as Response, next);

    const expectedStages = [{
      title: 'Your appeal<br/> details',
      ariaLabel: 'Your appeal details stage',
      active: false,
      completed: true
    }, {
      title: 'Your appeal<br/> argument',
      ariaLabel: 'Your appeal argument stage',
      active: false,
      completed: true
    }, {
      title: 'Your hearing<br/> details',
      ariaLabel: 'Your hearing details stage',
      active: false,
      completed: true
    }, {
      title: 'Your appeal<br/> decision',
      ariaLabel: 'Your appeal decision stage',
      active: false,
      completed: true
    }];

    expect(resRenderStub.calledOnce).to.equal(true);
    expectRenderedCalledOnceWithArgs(resRenderStub, 'application-overview.njk', {
      name: undefined,
      appealRefNumber: undefined,
      applicationNextStep: {
        descriptionParagraphs: ['Nothing to do next'],
        deadline: 'TBC'
      },
      history: expectedHistory,
      stages: expectedStages,
      saved: false,
      ended: undefined,
      transferredToUt: false,
      askForMoreTimeInFlight: false,
      askForMoreTime: false,
      saveAndAskForMoreTime: false,
      provideMoreEvidenceSection: false,
      showQueryManagement: false,
      showAppealRequests: false,
      showAppealRequestsInAppealEndedStatus: false,
      hasNewMessage: false,
      showHearingRequests: false,
      showPayLaterLink: false,
      hearingDetails: null,
      showChangeRepresentation: false,
      showFtpaApplicationLink: false,
      showAskForFeeRemission: false,
      showNonLegalRep: false,
      showAskForSomethingInEndedState: false,
      isNonLegalRep: true,
      hasNonLegalRep: false,
      isPostDecisionState: false,
      previousPage: paths.common.casesList,
      updateNlrPath: paths.nonLegalRep.updateName,
      addNonLegalRepPath: paths.nonLegalRep.addNonLegalRep,
      previousPageText: i18n.components.back.backToCasesList
    });
  });

  it('getApplicationOverview should pass hasNonLegalRep and paths if hasActiveNlr', async () => {
    setActiveNlr(req);
    await getApplicationOverview(updateAppealService as UpdateAppealService)(req as Request, res as Response, next);

    const expectedStages = [{
      title: 'Your appeal<br/> details',
      ariaLabel: 'Your appeal details stage',
      active: false,
      completed: true
    }, {
      title: 'Your appeal<br/> argument',
      ariaLabel: 'Your appeal argument stage',
      active: false,
      completed: true
    }, {
      title: 'Your hearing<br/> details',
      ariaLabel: 'Your hearing details stage',
      active: false,
      completed: true
    }, {
      title: 'Your appeal<br/> decision',
      ariaLabel: 'Your appeal decision stage',
      active: false,
      completed: true
    }];

    expect(resRenderStub.calledOnce).to.equal(true);
    expectRenderedCalledOnceWithArgs(resRenderStub, 'application-overview.njk', {
      name: undefined,
      appealRefNumber: undefined,
      applicationNextStep: {
        descriptionParagraphs: ['Nothing to do next'],
        deadline: 'TBC'
      },
      history: expectedHistory,
      stages: expectedStages,
      saved: false,
      ended: undefined,
      transferredToUt: false,
      askForMoreTimeInFlight: false,
      askForMoreTime: false,
      saveAndAskForMoreTime: false,
      provideMoreEvidenceSection: false,
      showAppealRequests: false,
      showAppealRequestsInAppealEndedStatus: false,
      hasNewMessage: false,
      showQueryManagement: true,
      showHearingRequests: false,
      showPayLaterLink: false,
      hearingDetails: null,
      showChangeRepresentation: true,
      showFtpaApplicationLink: false,
      showAskForFeeRemission: false,
      showNonLegalRep: true,
      showAskForSomethingInEndedState: false,
      isNonLegalRep: false,
      hasNonLegalRep: true,
      isPostDecisionState: false,
      previousPage: paths.common.casesList,
      updateNlrPath: paths.nonLegalRep.updateName,
      addNonLegalRepPath: paths.nonLegalRep.addAnotherNonLegalRep,
      previousPageText: i18n.components.back.backToCasesList
    });
  });

  it('getApplicationOverview should render application-overview.njk with options and IDAM name#1', async () => {
    req.idam = {
      userDetails: {
        uid: 'user-id',
        name: 'Alex Developer',
        given_name: 'Alex',
        family_name: 'Developer',
        sub: 'email@test.com'
      }
    };
    req.session.appeal.appealStatus = 'appealStarted';
    req.session.appeal.appealReferenceNumber = 'appealNumber';

    await getApplicationOverview(updateAppealService as UpdateAppealService)(req as Request, res as Response, next);

    const expectedStages = [{
      title: 'Your appeal<br/> details',
      ariaLabel: 'Your appeal details stage',
      active: true,
      completed: false
    }, {
      title: 'Your appeal<br/> argument',
      ariaLabel: 'Your appeal argument stage',
      active: false,
      completed: false
    }, {
      title: 'Your hearing<br/> details',
      ariaLabel: 'Your hearing details stage',
      active: false,
      completed: false
    }, {
      title: 'Your appeal<br/> decision',
      ariaLabel: 'Your appeal decision stage',
      active: false,
      completed: false
    }];

    expect(resRenderStub.calledOnce).to.equal(true);
    expectRenderedCalledOnceWithArgs(resRenderStub, 'application-overview.njk', {
      name: 'Alex Developer',
      appealRefNumber: 'appealNumber',
      applicationNextStep: expectedNextStep,
      history: expectedHistory,
      stages: expectedStages,
      saved: false,
      ended: false,
      transferredToUt: false,
      askForMoreTimeInFlight: false,
      askForMoreTime: false,
      saveAndAskForMoreTime: false,
      showQueryManagement: false,
      provideMoreEvidenceSection: false,
      showAppealRequests: false,
      showAppealRequestsInAppealEndedStatus: false,
      hasNewMessage: false,
      showHearingRequests: false,
      showPayLaterLink: false,
      hearingDetails: null,
      showChangeRepresentation: false,
      showFtpaApplicationLink: false,
      showAskForFeeRemission: false,
      showAskForSomethingInEndedState: false,
      showNonLegalRep: false,
      isNonLegalRep: false,
      hasNonLegalRep: false,
      isPostDecisionState: false,
      previousPage: paths.common.casesList,
      updateNlrPath: paths.nonLegalRep.updateName,
      addNonLegalRepPath: paths.nonLegalRep.addNonLegalRep,
      previousPageText: i18n.components.back.backToCasesList
    });
  });

  it('getApplicationOverview should render application-overview.njk with options and IDAM name and no events', async () => {
    req.idam = {
      userDetails: {
        uid: 'anId',
        name: 'Alex Developer',
        given_name: 'Alex',
        family_name: 'Developer',
        sub: 'email@test.com'
      }
    };
    req.session.appeal.appealStatus = 'appealStarted';
    req.session.appeal.appealReferenceNumber = 'appealNumber';

    await getApplicationOverview(updateAppealService as UpdateAppealService)(req as Request, res as Response, next);

    const expectedStages = [{
      title: 'Your appeal<br/> details',
      ariaLabel: 'Your appeal details stage',
      active: true,
      completed: false
    }, {
      title: 'Your appeal<br/> argument',
      ariaLabel: 'Your appeal argument stage',
      active: false,
      completed: false
    }, {
      title: 'Your hearing<br/> details',
      ariaLabel: 'Your hearing details stage',
      active: false,
      completed: false
    }, {
      title: 'Your appeal<br/> decision',
      ariaLabel: 'Your appeal decision stage',
      active: false,
      completed: false
    }];

    expect(resRenderStub.calledOnce).to.equal(true);
    expectRenderedCalledOnceWithArgs(resRenderStub, 'application-overview.njk', {
      name: 'Alex Developer',
      appealRefNumber: 'appealNumber',
      applicationNextStep: expectedNextStep,
      history: expectedHistory,
      stages: expectedStages,
      saved: false,
      ended: false,
      transferredToUt: false,
      askForMoreTimeInFlight: false,
      askForMoreTime: false,
      saveAndAskForMoreTime: false,
      provideMoreEvidenceSection: false,
      showQueryManagement: false,
      showAppealRequests: false,
      showAppealRequestsInAppealEndedStatus: false,
      hasNewMessage: false,
      showHearingRequests: false,
      showPayLaterLink: false,
      hearingDetails: null,
      showChangeRepresentation: false,
      showFtpaApplicationLink: false,
      showAskForFeeRemission: false,
      showAskForSomethingInEndedState: false,
      showNonLegalRep: false,
      isNonLegalRep: false,
      hasNonLegalRep: false,
      isPostDecisionState: false,
      previousPage: paths.common.casesList,
      updateNlrPath: paths.nonLegalRep.updateName,
      addNonLegalRepPath: paths.nonLegalRep.addNonLegalRep,
      previousPageText: i18n.components.back.backToCasesList
    });
  });

  it('getApplicationOverview should render with appealRefNumber application-overview.njk with options and IDAM name', async () => {
    req.idam = {
      userDetails: {
        uid: 'user-id',
        name: 'Alex Developer',
        given_name: 'Alex',
        family_name: 'Developer',
        sub: 'email@test.com'
      }
    };
    req.session.appeal.appealStatus = 'appealStarted';
    req.session.appeal.application.homeOfficeRefNumber = 'A1234567';
    req.session.appeal.application.appealType = 'something';
    req.session.appeal.appealReferenceNumber = 'RP/50004/2020';
    req.session.appeal.utAppealReferenceNumber = null;

    await getApplicationOverview(updateAppealService as UpdateAppealService)(req as Request, res as Response, next);

    const expectedNextStep = {
      descriptionParagraphs: [
        'You need to finish telling us about your appeal.',
        'You will need to have your Home Office decision letter with you to answer some questions.'
      ],
      info: null,
      cta: { url: '/about-appeal' },
      allowedAskForMoreTime: false,
      deadline: null
    };

    const expectedStages = [{
      title: 'Your appeal<br/> details',
      ariaLabel: 'Your appeal details stage',
      active: true,
      completed: false
    }, {
      title: 'Your appeal<br/> argument',
      ariaLabel: 'Your appeal argument stage',
      active: false,
      completed: false
    }, {
      title: 'Your hearing<br/> details',
      ariaLabel: 'Your hearing details stage',
      active: false,
      completed: false
    }, {
      title: 'Your appeal<br/> decision',
      ariaLabel: 'Your appeal decision stage',
      active: false,
      completed: false
    }];

    expect(resRenderStub.calledOnce).to.equal(true);
    expectRenderedCalledOnceWithArgs(resRenderStub, 'application-overview.njk', {
      name: 'Alex Developer',
      appealRefNumber: 'RP/50004/2020',
      applicationNextStep: expectedNextStep,
      history: expectedHistory,
      stages: expectedStages,
      saved: false,
      ended: false,
      transferredToUt: false,
      showQueryManagement: false,
      askForMoreTimeInFlight: false,
      askForMoreTime: false,
      saveAndAskForMoreTime: false,
      provideMoreEvidenceSection: false,
      showAppealRequests: false,
      showAppealRequestsInAppealEndedStatus: false,
      hasNewMessage: false,
      showHearingRequests: false,
      showPayLaterLink: false,
      hearingDetails: null,
      showChangeRepresentation: false,
      showFtpaApplicationLink: false,
      showAskForFeeRemission: false,
      showAskForSomethingInEndedState: false,
      showNonLegalRep: false,
      isNonLegalRep: false,
      hasNonLegalRep: false,
      isPostDecisionState: false,
      previousPage: paths.common.casesList,
      updateNlrPath: paths.nonLegalRep.updateName,
      addNonLegalRepPath: paths.nonLegalRep.addNonLegalRep,
      previousPageText: i18n.components.back.backToCasesList
    });
  });

  it('should render with only showAskForFeeRemission property', async function () {
    req.idam = {
      userDetails: {
        uid: 'user-id',
        name: 'Alex Developer',
        given_name: 'Alex',
        family_name: 'Developer',
        sub: 'email@test.com'
      }
    };
    req.session.appeal.appealStatus = 'appealStarted';
    req.session.appeal.application.homeOfficeRefNumber = 'A1234567';
    req.session.appeal.appealReferenceNumber = 'RP/50004/2020';
    req.session.appeal.paymentStatus = 'Paid';

    await getApplicationOverview(updateAppealService as UpdateAppealService)(req as Request, res as Response, next);

    expect(resRenderStub.callCount).to.equal(1);
    expect(resRenderStub.calledWith('application-overview.njk', sinon.match.has('showAskForFeeRemission', true))).to.equal(true);
  });

  it('getApplicationOverview should render with appealRefNumber application-overview.njk with options and entered name', async () => {
    req.idam = {
      userDetails: {
        uid: 'user-id',
        name: 'Alex Developer',
        given_name: 'Alex',
        family_name: 'Developer',
        sub: 'email@test.com'
      }
    };
    req.session.appeal.appealStatus = 'appealStarted';
    req.session.appeal.application.homeOfficeRefNumber = 'A1234567';
    req.session.appeal.appealReferenceNumber = 'RP/50004/2020';
    req.session.appeal.application.appealType = 'something';
    req.session.appeal.application.personalDetails.givenNames = 'Appellant';
    req.session.appeal.application.personalDetails.familyName = 'Name';

    await getApplicationOverview(updateAppealService as UpdateAppealService)(req as Request, res as Response, next);

    const expectedNextStep = {
      descriptionParagraphs: [
        'You need to finish telling us about your appeal.',
        'You will need to have your Home Office decision letter with you to answer some questions.'
      ],
      info: null,
      cta: { url: '/about-appeal' },
      allowedAskForMoreTime: false,
      deadline: null
    };

    const expectedStages = [{
      title: 'Your appeal<br/> details',
      ariaLabel: 'Your appeal details stage',
      active: true,
      completed: false
    }, {
      title: 'Your appeal<br/> argument',
      ariaLabel: 'Your appeal argument stage',
      active: false,
      completed: false
    }, {
      title: 'Your hearing<br/> details',
      ariaLabel: 'Your hearing details stage',
      active: false,
      completed: false
    }, {
      title: 'Your appeal<br/> decision',
      ariaLabel: 'Your appeal decision stage',
      active: false,
      completed: false
    }];

    expect(resRenderStub.calledOnce).to.equal(true);
    expectRenderedCalledOnceWithArgs(resRenderStub, 'application-overview.njk', {
      name: 'Appellant Name',
      appealRefNumber: 'RP/50004/2020',
      applicationNextStep: expectedNextStep,
      history: expectedHistory,
      stages: expectedStages,
      saved: false,
      ended: false,
      transferredToUt: false,
      askForMoreTimeInFlight: false,
      askForMoreTime: false,
      showQueryManagement: false,
      saveAndAskForMoreTime: false,
      provideMoreEvidenceSection: false,
      showAppealRequests: false,
      showAppealRequestsInAppealEndedStatus: false,
      hasNewMessage: false,
      showHearingRequests: false,
      showPayLaterLink: false,
      hearingDetails: null,
      showChangeRepresentation: false,
      showFtpaApplicationLink: false,
      showAskForFeeRemission: false,
      showAskForSomethingInEndedState: false,
      showNonLegalRep: false,
      isNonLegalRep: false,
      hasNonLegalRep: false,
      isPostDecisionState: false,
      previousPage: paths.common.casesList,
      updateNlrPath: paths.nonLegalRep.updateName,
      addNonLegalRepPath: paths.nonLegalRep.addNonLegalRep,
      previousPageText: i18n.components.back.backToCasesList
    });
  });

  it('getApplicationOverview should render application-overview.njk with hasNewMessage', async () => {
    req.idam = {
      userDetails: {
        uid: 'anId',
        name: 'Alex Developer',
        given_name: 'Alex',
        family_name: 'Developer',
        sub: 'email@test.com'
      }
    };
    req.session.appeal.appealStatus = 'appealStarted';
    req.session.appeal.appealReferenceNumber = 'DRAFT';
    req.session.appeal.qmLegalRepresentativeQueries = {
      roleOnCase: '',
      caseMessages: [
        { id: 'NewQuery' },
        { id: 'HMCTS', parentId: 'NewQuery' },
        { id: 'Respond', isClosed: 'No' }
      ]
    };

    await getApplicationOverview(updateAppealService as UpdateAppealService)(req as Request, res as Response, next);

    const expectedStages = [{
      title: 'Your appeal<br/> details',
      ariaLabel: 'Your appeal details stage',
      active: true,
      completed: false
    }, {
      title: 'Your appeal<br/> argument',
      ariaLabel: 'Your appeal argument stage',
      active: false,
      completed: false
    }, {
      title: 'Your hearing<br/> details',
      ariaLabel: 'Your hearing details stage',
      active: false,
      completed: false
    }, {
      title: 'Your appeal<br/> decision',
      ariaLabel: 'Your appeal decision stage',
      active: false,
      completed: false
    }];

    expect(resRenderStub.calledOnce).to.equal(true);
    expectRenderedCalledOnceWithArgs(resRenderStub, 'application-overview.njk', {
      name: 'Alex Developer',
      appealRefNumber: null,
      applicationNextStep: expectedNextStep,
      history: expectedHistory,
      stages: expectedStages,
      saved: false,
      ended: false,
      transferredToUt: false,
      askForMoreTimeInFlight: false,
      askForMoreTime: false,
      saveAndAskForMoreTime: false,
      provideMoreEvidenceSection: false,
      showAppealRequests: false,
      showAppealRequestsInAppealEndedStatus: false,
      hasNewMessage: true,
      showHearingRequests: false,
      showPayLaterLink: false,
      hearingDetails: null,
      showChangeRepresentation: false,
      showFtpaApplicationLink: false,
      showAskForFeeRemission: false,
      showAskForSomethingInEndedState: false,
      showNonLegalRep: false,
      showQueryManagement: false,
      isNonLegalRep: false,
      hasNonLegalRep: false,
      isPostDecisionState: false,
      previousPage: paths.common.casesList,
      updateNlrPath: paths.nonLegalRep.updateName,
      addNonLegalRepPath: paths.nonLegalRep.addNonLegalRep,
      previousPageText: i18n.components.back.backToCasesList
    });
  });

  it('should render showNonLegalRep when the state is in progress', async () => {
    for (const state of nonEndedStates) {
      req.session.appeal.appealStatus = state;
      await getApplicationOverview(updateAppealService as UpdateAppealService)(req as Request, res as Response, next);
      expect(resRenderStub).to.be.calledWithMatch('application-overview.njk', { showNonLegalRep: true });
    }
  });

  it('should not render showNonLegalRep when the state is appealStarted or ended', async () => {
    const nonLegalRepHiddenStates = [States.APPEAL_STARTED.id, States.ENDED.id];
    for (const state of nonLegalRepHiddenStates) {
      req.session.appeal.appealStatus = state;
      await getApplicationOverview(updateAppealService as UpdateAppealService)(req as Request, res as Response, next);
      expect(resRenderStub).to.be.calledWithMatch('application-overview.njk', { showNonLegalRep: false });
    }
  });

  it('should render showNonLegalRep when the state is pendingPayment', async () => {
    req.session.appeal.appealStatus = States.PENDING_PAYMENT.id;
    await getApplicationOverview(updateAppealService as UpdateAppealService)(req as Request, res as Response, next);
    expect(resRenderStub).to.be.calledWithMatch('application-overview.njk', { showNonLegalRep: true });
  });

  it('should render showAskForSomethingInEndedState property when the state in ended', async () => {
    req.idam = {
      userDetails: {
        uid: 'user-id',
        name: 'Alex Developer',
        given_name: 'Alex',
        family_name: 'Developer',
        sub: 'email@test.com'
      }
    };
    req.session.appeal.appealStatus = 'ended';
    req.session.appeal.application.homeOfficeRefNumber = 'A1234567';
    req.session.appeal.appealReferenceNumber = 'RP/50004/2020';
    req.session.appeal.application.personalDetails.givenNames = 'Appellant';
    req.session.appeal.application.personalDetails.familyName = 'Name';
    req.session.appeal.hearing = {
      hearingCentre: 'taylorHouse',
      date: '2024-04-09T20:30:00.000',
      time: '240'
    };

    await getApplicationOverview(updateAppealService as UpdateAppealService)(req as Request, res as Response, next);

    expect(resRenderStub.callCount).to.equal(1);
    expect(resRenderStub.calledWith('application-overview.njk', sinon.match.has('showAskForSomethingInEndedState', true))).to.equal(true);
  });

  it('getApplicationOverview should catch an exception and call next()', async () => {
    const error = new Error('the error');
    res.render = sandbox.stub().throws(error);

    req.session.appeal.appealStatus = 'appealStarted';
    req.session.appeal.appealReferenceNumber = 'appealNumber';

    await getApplicationOverview(updateAppealService as UpdateAppealService)(req as Request, res as Response, next);
    expect(next.calledOnceWith(error)).to.equal(true);
  });

  it('getAppealRefNumber with appeal ref number', () => {
    const req = {
      session: {
        appeal: {
          appealReferenceNumber: 'RP/5004/2020'

        }
      }
    };
    const { appealReferenceNumber } = req.session.appeal;
    const result = getAppealRefNumber(appealReferenceNumber);
    expect(result).to.equal(appealReferenceNumber);
  });

  it('getAppealRefNumber with inital draft ', () => {
    const req = {
      session: {
        appeal: {
          appealReferenceNumber: 'DRAFT'
        }
      }
    };
    const { appealReferenceNumber } = req.session.appeal;
    const result = getAppealRefNumber(appealReferenceNumber);
    expect(result).to.be.null;
    expect(result || 'none').to.equal('none');
  });

  it('checkAppealEnded with ended case ', () => {
    const req = {
      session: {
        appeal: {
          appealStatus: 'ended'
        }
      }
    };
    const { appealStatus } = req.session.appeal;
    const result = checkAppealEnded(appealStatus);
    expect(result).to.equal(true);
  });

  it('checkAppealEnded with case not ended', () => {
    const req = {
      session: {
        appeal: {
          appealStatus: 'draft'
        }
      }
    };
    const { appealStatus } = req.session.appeal;
    const result = checkAppealEnded(appealStatus);
    expect(result).to.equal(false);
  });

  it('checkEnableProvideMoreEvidenceSection should return true when in preHearing state', () => {
    const req = {
      session: {
        appeal: {
          appealStatus: States.PRE_HEARING.id
        }
      }
    };
    const { appealStatus } = req.session.appeal;
    const result = checkEnableProvideMoreEvidenceSection(appealStatus, true);
    expect(result).to.equal(true);
  });

  it('checkEnableProvideMoreEvidenceSection should return true when in respondentReview state', () => {
    const req = {
      session: {
        appeal: {
          appealStatus: States.RESPONDENT_REVIEW.id
        }
      }
    };
    const { appealStatus } = req.session.appeal;
    const result = checkEnableProvideMoreEvidenceSection(appealStatus, true);
    expect(result).to.equal(true);
  });

  it('getHearingDetails with case not ended', () => {
    req.session.appeal.hearing = {
      hearingCentre: 'taylorHouse',
      date: '2022-02-02T20:30:00.000',
      time: '240'
    };
    const result = getHearingDetails(req as Request);
    expect(result.hearingCentre).to.equal('Taylor House');
    expect(result.date).to.equal('02 February 2022');
    expect(result.time).to.equal('8:30 pm');
  });

  it('showAppealRequests should return true when in appealSubmitted state', () => {
    const result = showAppealRequestSection(States.APPEAL_SUBMITTED.id, true);
    expect(result).to.equal(true);
  });

  it('showAppealRequests should return true when in paymentPending state', () => {
    const result = showAppealRequestSection(States.PENDING_PAYMENT.id, true);
    expect(result).to.equal(true);
  });

  it('showAppealRequests should return false when in ended state', () => {
    const result = showAppealRequestSection(States.ENDED.id, true);
    expect(result).to.equal(false);
  });

  it('showHearingRequests should return false when in appealSubmitted state', () => {
    const result = showHearingRequestSection(States.APPEAL_SUBMITTED.id);
    expect(result).to.equal(false);
  });

  it('showHearingRequests should return true when in prepareForHearing state', () => {
    const result = showHearingRequestSection(States.PREPARE_FOR_HEARING.id);
    expect(result).to.equal(true);
  });

  it('showAppealRequestsInAppealEndedStatus should return true when in ended state', () => {
    const result = showAppealRequestSectionInAppealEndedStatus(States.ENDED.id, true);
    expect(result).to.equal(true);
  });

  it('isPostDecisionState should return true when in decided state', () => {
    const result = isPostDecisionState(States.DECIDED.id);
    expect(result).to.equal(true);
  });

  it('isPostDecisionState should return true when in ftpaDecided state', () => {
    const result = isPostDecisionState(States.FTPA_DECIDED.id);
    expect(result).to.equal(true);
  });

  it('isPostDecisionState should return true when in ftpaSubmitted state', () => {
    const result = isPostDecisionState(States.FTPA_SUBMITTED.id);
    expect(result).to.equal(true);
  });

  it('isPostDecisionState should return false when in state other than decided, ftpaDecided or ftpaSubmitted', () => {
    const result = isPostDecisionState(States.APPEAL_SUBMITTED.id);
    expect(result).to.equal(false);
  });

  it('showFtpaApplicationLink should return false when appellant ftpa appeal is submitted', () => {
    const appeal = {
      ...req.session.appeal,
      appealStatus: States.FTPA_SUBMITTED.id,
      ftpaAppellantApplicationDate: '2020-01-01'
    };
    const result = showFtpaApplicationLink(appeal, true);
    expect(result).to.equal(false);
  });

  it('showFtpaApplicationLink should return false when appellant ftpa appeal is decided', () => {
    const appeal = {
      ...req.session.appeal,
      appealStatus: States.FTPA_DECIDED.id,
      ftpaAppellantApplicationDate: '2020-01-01'
    };
    const result = showFtpaApplicationLink(appeal, true);
    expect(result).to.equal(false);
  });

  it('showFtpaApplicationLink should return true when respondent ftpa appeal is submitted', () => {
    const appeal = {
      ...req.session.appeal,
      appealStatus: States.FTPA_SUBMITTED.id,
      ftpaRespondentApplicationDate: '2020-01-01'
    };
    const result = showFtpaApplicationLink(appeal, true);
    expect(result).to.equal(true);
  });

  it('showFtpaApplicationLink should return true when respondent ftpa appeal is decided', () => {
    const appeal = {
      ...req.session.appeal,
      appealStatus: States.FTPA_DECIDED.id,
      ftpaRespondentApplicationDate: '2020-01-01'
    };
    const result = showFtpaApplicationLink(appeal, true);
    expect(result).to.equal(true);
  });

  it('showFtpaApplicationLink should return false before ftpa submitted state', () => {
    const appeal = {
      ...req.session.appeal,
      appealStatus: States.DECIDED.id
    };
    const result = showFtpaApplicationLink(appeal, true);
    expect(result).to.equal(false);
  });

  it('getAppealRefNumber should return null for DRAFT reference', () => {
    const result = getAppealRefNumber('DRAFT');
    expect(result).to.be.null;
    expect(result || 'none').to.equal('none');
  });

  it('getAppealRefNumber should return the appeal reference number', () => {
    const result = getAppealRefNumber('PA12345');
    expect(result).to.equal('PA12345');
  });

  it('checkAppealEnded should return true for ENDED status', () => {
    const result = checkAppealEnded('ENDED');
    expect(result).to.equal(true);
  });

  it('checkAppealEnded should return false for non-ENDED status', () => {
    const result = checkAppealEnded('SUBMITTED');
    expect(result).to.equal(false);
  });

  it('getAppellantName should return name from session appeal details', () => {
    req.session.appeal.application.personalDetails.givenNames = 'John';
    req.session.appeal.application.personalDetails.familyName = 'Doe';
    const result = getAppellantName(req as Request);
    expect(result).to.equal('John Doe');
  });

  it('getAppellantName should return name from idam userDetails', () => {
    req.idam.userDetails.name = 'ATest User';
    const result = getAppellantName(req as Request);
    expect(result).to.equal('ATest User');
  });

  it('getHearingDetails should return null if no hearing details', () => {
    const result = getHearingDetails(req as Request);
    expect(result).to.be.null;
    expect(result || 'none').to.equal('none');
  });

  it('getHearingDetails should return hearing details if present', () => {
    req.session.appeal['hearing'] = { hearingCentre: null, time: null, date: '2022-10-10' };
    const result = getHearingDetails(req as Request);
    expect(result).to.deep.equal({
      hearingCentre: '',
      time: '12:00 am',
      date: '10 October 2022'
    });
  });

  it('checkEnableProvideMoreEvidenceSection should return true if state is pre-addendum', () => {
    const result = checkEnableProvideMoreEvidenceSection(States.RESPONDENT_REVIEW.id, true);
    expect(result).to.equal(true);
  });

  it('showAppealRequestSection should return true if state is in list', () => {
    const result = showAppealRequestSection(States.APPEAL_SUBMITTED.id, true);
    expect(result).to.equal(true);
  });

  it('showAppealRequestSectionInAppealEndedStatus should return true if appeal ended', () => {
    const result = showAppealRequestSectionInAppealEndedStatus(States.ENDED.id, true);
    expect(result).to.equal(true);
  });

  it('showHearingRequestSection should return true if state is in list', () => {
    const result = showHearingRequestSection(States.PREPARE_FOR_HEARING.id);
    expect(result).to.equal(true);
  });

  it('isAppealInProgress should return true if appeal is in progress', () => {
    for (const state of nonEndedStates) {
      const result = isAppealInProgress(state, true);
      expect(result).to.equal(true);
    }
  });

  it('isAppealInProgress should return false if appeal is not in progress', () => {
    for (const state of endedStates) {
      const result = isAppealInProgress(state, true);
      expect(result).to.equal(false);
    }
  });

  it('showFtpaApplicationLink should return false when appellant ftpa appeal is submitted', () => {
    const appeal = {
      ...req.session.appeal,
      appealStatus: States.FTPA_SUBMITTED.id,
      ftpaAppellantApplicationDate: '2020-01-01'
    };
    const result = showFtpaApplicationLink(appeal, true);
    expect(result).to.equal(false);
  });

  it('showFtpaApplicationLink should return false when appellant ftpa appeal is decided', () => {
    const appeal = {
      ...req.session.appeal,
      appealStatus: States.FTPA_DECIDED.id,
      ftpaAppellantApplicationDate: '2020-01-01'
    };
    const result = showFtpaApplicationLink(appeal, true);
    expect(result).to.equal(false);
  });

  it('showFtpaApplicationLink should return true when respondent ftpa appeal is submitted', () => {
    const appeal = {
      ...req.session.appeal,
      appealStatus: States.FTPA_SUBMITTED.id,
      ftpaRespondentApplicationDate: '2020-01-01'
    };
    const result = showFtpaApplicationLink(appeal, true);
    expect(result).to.equal(true);
  });

  it('showFtpaApplicationLink should return true when respondent ftpa appeal is decided', () => {
    const appeal = {
      ...req.session.appeal,
      appealStatus: States.FTPA_DECIDED.id,
      ftpaRespondentApplicationDate: '2020-01-01'
    };
    const result = showFtpaApplicationLink(appeal, true);
    expect(result).to.equal(true);
  });

  it('should return false if not citizen', () => {
    expect(checkEnableProvideMoreEvidenceSection(States.RESPONDENT_REVIEW.id, false)).to.equal(false);
    expect(checkEnableProvideMoreEvidenceSection('preHearingOutOfCountryFeatureDisabled', false)).to.equal(false);
    expect(showAppealRequestSection(States.APPEAL_SUBMITTED.id, false)).to.equal(false);
    expect(showAppealRequestSectionInAppealEndedStatus(States.ENDED.id, false)).to.equal(false);
    expect(isAppealInProgress(States.APPEAL_SUBMITTED.id, false)).to.equal(false);
    expect(showFtpaApplicationLink({
      ...req.session.appeal,
      appealStatus: States.FTPA_SUBMITTED.id,
      ftpaAppellantApplicationDate: '2020-01-01'
    }, false)).to.equal(false);
  });

  describe('getApplicationOverview with DLRM refund enabled paymentLink', function () {
    const tests = [
      { args: 'approved', expected: false },
      { args: 'partiallyApproved', expected: false },
      { args: 'rejected', expected: true }
    ];

    tests.forEach(({ args, expected }) => {
      it(`getApplicationOverview with DLRM refund enabled and remissionOption ${args} should render application-overview.njk with option showPayLaterLink ${expected}`, async function () {
        const recordRemissionEvent = [{
          'id': 'recordRemissionDecision',
          'createdDate': '2024-03-07T15:36:26.099'
        } as HistoryEvent];
        mockCcdService = {
          getCaseHistory: sandbox.stub().returns(recordRemissionEvent)
        } as Partial<CcdService>;

        updateAppealService = {
          getAuthenticationService: sandbox.stub().returns(mockAuthenticationService),
          getCcdService: sandbox.stub().returns(mockCcdService)
        };

        req.session.appeal.appealStatus = 'appealSubmitted';
        req.session.appeal.application.homeOfficeRefNumber = 'A1234567';
        req.session.appeal.appealReferenceNumber = 'RP/50004/2020';
        req.session.appeal.application.personalDetails.givenNames = 'Appellant';
        req.session.appeal.application.personalDetails.familyName = 'Name';
        req.session.appeal.application.appealType = 'protection';
        req.session.appeal.paAppealTypeAipPaymentOption = 'payLater';
        req.session.appeal.application.remissionOption = 'feeWaiverFromHo';
        req.session.appeal.application.remissionDecision = args;

        await getApplicationOverview(updateAppealService as UpdateAppealService)(req as Request, res as Response, next);

        const stubRender = res.render as SinonStub;
        expect(stubRender.getCall(0).args[0]).to.equal('application-overview.njk');
        expect(stubRender.getCall(0).args[1].showPayLaterLink).to.equal(expected);
      });
    });
  });

  describe('getApplicationOverview with DLRM refund enabled paymentLink and refund confirmation completed', function () {
    const tests = [
      { refundConfirmation: false, status: 'Paid', expected: false },
      { refundConfirmation: true, status: 'Paid', expected: true },
      { refundConfirmation: false, status: 'Payment pending', expected: true }
    ];

    tests.forEach(({ refundConfirmation, status, expected }) => {
      it(`getApplicationOverview with DLRM refund enabled and refundConfirmation is ${refundConfirmation} and paymentStatus is ${status} should render application-overview.njk with option showPayLaterLink ${expected}`, async function () {
        const recordRemissionEvent = [{
          'id': 'recordRemissionDecision',
          'createdDate': '2024-03-07T15:36:26.099'
        } as HistoryEvent];
        mockCcdService = {
          getCaseHistory: sandbox.stub().returns(recordRemissionEvent)
        } as Partial<CcdService>;

        updateAppealService = {
          getAuthenticationService: sandbox.stub().returns(mockAuthenticationService),
          getCcdService: sandbox.stub().returns(mockCcdService)
        };

        req.session.appeal.appealStatus = 'appealSubmitted';
        req.session.appeal.application.homeOfficeRefNumber = 'A1234567';
        req.session.appeal.appealReferenceNumber = 'RP/50004/2020';
        req.session.appeal.application.personalDetails.givenNames = 'Appellant';
        req.session.appeal.application.personalDetails.familyName = 'Name';
        req.session.appeal.application.appealType = 'protection';
        req.session.appeal.paAppealTypeAipPaymentOption = 'payLater';
        req.session.appeal.application.remissionOption = 'feeWaiverFromHo';
        req.session.appeal.application.remissionDecision = 'rejected';
        req.session.appeal.application.refundConfirmationApplied = refundConfirmation;
        req.session.appeal.paymentStatus = status;

        await getApplicationOverview(updateAppealService as UpdateAppealService)(req as Request, res as Response, next);

        const stubRender = res.render as SinonStub;
        expect(stubRender.getCall(0).args[0]).to.equal('application-overview.njk');
        expect(stubRender.getCall(0).args[1].showPayLaterLink).to.equal(expected);
      });
    });
  });

  it('getLoadCase with caseId query param should call loadAppealByCaseId and render', async () => {
    req.query = { caseId: '123' };
    req.idam = {
      userDetails: {
        uid: 'anId',
        name: 'Alex Developer',
        given_name: 'Alex',
        family_name: 'Developer',
        sub: 'email@test.com'
      }
    };
    req.session.appeal.appealStatus = 'appealStarted';
    req.session.appeal.appealReferenceNumber = 'DRAFT';

    const loadAppealByCaseIdStub = sandbox.stub().resolves();
    updateAppealService.loadAppealByCaseId = loadAppealByCaseIdStub;

    await getLoadCase(updateAppealService as UpdateAppealService)(req as Request, res as Response, next);

    expect(loadAppealByCaseIdStub).to.be.calledWith('123', req);
    expect(res.redirect).to.be.calledOnceWith(paths.common.overview);
  });

  it('getLoadCase with caseId query param should redirect to cases list and render error if loadAppealByCaseId fails', async () => {
    req.query = { caseId: '123' };
    req.idam = {
      userDetails: {
        uid: 'anId',
        name: 'Alex Developer',
        given_name: 'Alex',
        family_name: 'Developer',
        sub: 'email@test.com'
      }
    };
    req.session.appeal.appealStatus = 'appealStarted';
    req.session.appeal.appealReferenceNumber = 'DRAFT';

    const loadAppealByCaseIdStub = sandbox.stub().rejects();
    updateAppealService.loadAppealByCaseId = loadAppealByCaseIdStub;

    await getLoadCase(updateAppealService as UpdateAppealService)(req as Request, res as Response, next);

    expect(loadAppealByCaseIdStub).to.be.calledWith('123', req);
    expect(res.render).to.not.be.calledOnceWith();
    expect(res.redirect).to.be.calledOnceWith(`${paths.common.casesList}?errorCode=${ErrorCode.caseNotFound}&caseId=123`);
  });

  it('getApplicationOverview without caseId and no appeal in session should redirect to cases list', async () => {
    req.query = {};
    req.session.appeal = {} as any;

    await getApplicationOverview(updateAppealService as UpdateAppealService)(req as Request, res as Response, next);

    expect(res.redirect).to.have.been.calledWith(paths.common.casesList);
  });

  it('getApplicationOverview without caseId and no appeal at all should redirect to cases list', async () => {
    req.query = {};
    req.session.appeal = undefined;

    await getApplicationOverview(updateAppealService as UpdateAppealService)(req as Request, res as Response, next);

    expect(res.redirect).to.have.been.calledWith(paths.common.casesList);
  });

  describe('hasNewMessage', () => {
    it('returns false when no queries', () => {
      expect(hasNewMessage({} as Appeal)).to.equal(false);
    });

    it('returns false when no queries without parentId', () => {
      const appeal: Appeal = {
        qmLegalRepresentativeQueries: {
          caseMessages: [
            { parentId: 'someId' },
            { parentId: 'someId2' },
            { parentId: 'someId3' }
          ]
        }
      } as Appeal;
      expect(hasNewMessage(appeal)).to.equal(false);
    });

    it('returns false when queries have parentId but odd message thread not outgoing comms', () => {
      const appeal: Partial<Appeal> = {
        qmLegalRepresentativeQueries: {
          caseMessages: [
            { id: '1' },
            { id: '2', parentId: '1' },
            { id: '3', parentId: '1'  }
          ]
        }
      } as Partial<Appeal>;
      expect(hasNewMessage(appeal as Appeal)).to.equal(false);
    });

    it('returns true when queries have parentId with even message thread count not outgoing comms', () => {
      const appeal: Partial<Appeal> = {
        qmLegalRepresentativeQueries: {
          caseMessages: [
            { id: '1' },
            { id: '2', parentId: '1' },
            { id: '3'  }
          ]
        }
      } as Partial<Appeal>;
      expect(hasNewMessage(appeal as Appeal)).to.equal(true);
    });

    it('returns false when queries are respond but are closed', () => {
      const appeal: Partial<Appeal> = {
        qmLegalRepresentativeQueries: {
          caseMessages: [
            { id: '1' },
            { id: '2', parentId: '1', isClosed: 'Yes' },
            { id: '3'  }
          ]
        }
      } as Partial<Appeal>;
      expect(hasNewMessage(appeal as Appeal)).to.equal(false);
    });

    it('returns false when queries have parentId but even message thread outgoing comms', () => {
      const appeal: Partial<Appeal> = {
        qmLegalRepresentativeQueries: {
          caseMessages: [
            { id: '1', isHmctsStaff: 'Yes' },
            { id: '2', parentId: '1' },
            { id: '3'  }
          ]
        }
      } as Partial<Appeal>;
      expect(hasNewMessage(appeal as Appeal)).to.equal(false);
    });

    it('returns true when queries have parentId with odd message thread count outgoing comms', () => {
      const appeal: Partial<Appeal> = {
        qmLegalRepresentativeQueries: {
          caseMessages: [
            { id: '1', isHmctsStaff: 'Yes' },
            { id: '2', parentId: '1' },
            { id: '3', parentId: '1' }
          ]
        }
      } as Partial<Appeal>;
      expect(hasNewMessage(appeal as Appeal)).to.equal(true);
    });

    it('returns false when queries have parentId with odd message thread count outgoing comms but closed', () => {
      const appeal: Partial<Appeal> = {
        qmLegalRepresentativeQueries: {
          caseMessages: [
            { id: '1', isHmctsStaff: 'Yes' },
            { id: '2', parentId: '1' },
            { id: '3', parentId: '1', isClosed: 'Yes' }
          ]
        }
      } as Partial<Appeal>;
      expect(hasNewMessage(appeal as Appeal)).to.equal(false);
    });
  });
});
