import { Request, Response } from 'express';
import session from 'express-session';
import { SinonSpy, SinonStub } from 'sinon';
import {
  createSummaryRowsFrom,
  getCheckAndSend,
  getFinishPayment,
  getPayLater,
  postCheckAndSend,
  setupCheckAndSendController
} from '../../../app/controllers/appeal-application/check-and-send';
import { FEATURE_FLAGS } from '../../../app/data/constants';
import { paths } from '../../../app/paths';
import LaunchDarklyService from '../../../app/service/launchDarkly-service';
import PaymentService from '../../../app/service/payments-service';
import UpdateAppealService from '../../../app/service/update-appeal-service';
import Logger from '../../../app/utils/logger';
import { addSummaryRow } from '../../../app/utils/summary-list';
import { formatTextForCYA } from '../../../app/utils/utils';
import i18n from '../../../locale/en.json';
import { expect, sinon } from '../../utils/testUtils';
import { createDummyAppealApplication } from '../mockData/mock-appeal';

const express = require('express');

function getMockedSummaryRows(appealType = 'protection'): SummaryRow[] {
  return [{
    key: { text: 'Currently living in the UK' },
    value: { html: 'No' },
    actions: { items: [{ href: '/in-the-uk?edit', text: 'Change', visuallyHiddenText: 'Currently living in the UK' }] }
  }, {
    key: { text: 'Appeal type' },
    value: { html: 'Protection' },
    actions: { items: [{ href: '/appeal-type?edit', text: 'Change', visuallyHiddenText: 'Appeal type' }] }
  }, {
    key: { text: 'What date did you leave the UK after your Protection claim was refused?' },
    value: { html: '19 February 2022' },
    actions: {
      items: [{
        href: '/ooc-protection-departure-date?edit',
        text: 'Change',
        visuallyHiddenText: 'What date did you leave the UK after your Protection claim was refused?'
      }]
    }
  }, {
    key: { text: 'Outside UK when application was made' },
    value: { html: 'No' },
    actions: {
      items: [{
        href: '/ooc-hr-eea?edit',
        text: 'Change',
        visuallyHiddenText: 'Outside UK when application was made'
      }]
    }
  }, {
    key: { text: 'Home Office reference number' },
    value: { html: 'A1234567' },
    actions: {
      items: [{
        href: '/home-office-reference-number?edit',
        text: 'Change',
        visuallyHiddenText: 'Home Office reference number'
      }]
    }
  }, {
    key: { text: 'Name' },
    value: { html: 'Pedro Jimenez' },
    actions: { items: [{ href: '/name?edit', text: 'Change', visuallyHiddenText: 'Name' }] }
  }, {
    key: { text: 'Date of birth' },
    value: { html: '10 October 1980' },
    actions: { items: [{ href: '/date-birth?edit', text: 'Change', visuallyHiddenText: 'Date of birth' }] }
  }, {
    key: { text: 'Nationality' },
    value: { html: 'Austrian' },
    actions: { items: [{ href: '/nationality?edit', text: 'Change', visuallyHiddenText: 'Nationality' }] }
  }, {
    key: { text: 'Date letter received' },
    value: { html: '16 February 2020' },
    actions: {
      items: [{
        href: '/date-letter-received?edit',
        text: 'Change',
        visuallyHiddenText: 'Date letter received'
      }]
    }
  }, {
    key: { text: 'Address' },
    value: { html: '28 The Street, Ukraine, 2378' },
    actions: { items: [{ href: '/out-of-country-address?edit', text: 'Change', visuallyHiddenText: 'Address' }] }
  }, {
    key: { text: 'Contact details' },
    value: { html: 'pedro.jimenez@example.net<br>07123456789' },
    actions: { items: [{ href: '/contact-preferences?edit', text: 'Change', visuallyHiddenText: 'Contact details' }] }
  }, {
    key: { text: 'Sponsor' },
    value: { html: 'Yes' },
    actions: { items: [{ href: '/has-sponsor-or-non-legal-rep?edit', text: 'Change', visuallyHiddenText: 'Sponsor' }] }
  }, {
    key: { text: 'Sponsor\'s name' },
    value: { html: 'Frank Smith' },
    actions: { items: [{ href: '/sponsor-name?edit', text: 'Change', visuallyHiddenText: 'Sponsor\'s name' }] }
  }, {
    key: { text: 'Sponsor\'s address' },
    value: { html: '39 The Street,<br>Ashtead<br>United Kingdom<br>KT21 1AA' },
    actions: { items: [{ href: '/sponsor-address?edit', text: 'Change', visuallyHiddenText: 'Sponsor\'s address' }] }
  }, {
    key: { text: 'Sponsor\'s contact details' },
    value: { html: 'frank.smith@example.net<br>07177777777' },
    actions: {
      items: [{
        href: '/sponsor-contact-preferences?edit',
        text: 'Change',
        visuallyHiddenText: 'Sponsor\'s contact details'
      }]
    }
  }, {
    key: { text: 'Sponsor has access to information' },
    value: { html: 'Yes' },
    actions: {
      items: [{
        href: '/sponsor-authorisation?edit',
        text: 'Change',
        visuallyHiddenText: 'Sponsor has access to information'
      }]
    }
  }, {
    key: { text: 'Home Office decision letter' },
    value: { html: '<a class=\'govuk-link\' target=\'_blank\' rel=\'noopener noreferrer\' href=\'/view/document/anId\'>name</a>' },
    actions: {
      items: [{
        href: '/home-office-upload-decision-letter?edit',
        text: 'Change',
        visuallyHiddenText: 'Home Office decision letter'
      }]
    }
  }];
}

function getMockedSummaryRowsPayment(appealType = 'protection'): SummaryRow[] {
  return [{
    key: { text: 'Currently living in the UK' },
    value: { html: 'No' },
    actions: { items: [{ href: '/in-the-uk?edit', text: 'Change', visuallyHiddenText: 'Currently living in the UK' }] }
  }, {
    key: { text: 'Appeal type' },
    value: { html: i18n.appealTypes[appealType].name },
    actions: { items: [{ href: '/appeal-type?edit', text: 'Change', visuallyHiddenText: 'Appeal type' }] }
  }, {
    key: { text: 'Outside UK when application was made' },
    value: { html: 'No' },
    actions: {
      items: [{
        href: '/ooc-hr-eea?edit',
        text: 'Change',
        visuallyHiddenText: 'Outside UK when application was made'
      }]
    }
  }, {
    key: { text: 'What date did you leave the UK after your application to stay in the country was refused?' },
    value: { html: '19 February 2022' },
    actions: {
      items: [{
        href: '/ooc-hr-inside?edit',
        text: 'Change',
        visuallyHiddenText: 'What date did you leave the UK after your application to stay in the country was refused?'
      }]
    }
  }, {
    key: { text: 'Home Office reference number' },
    value: { html: 'A1234567' },
    actions: {
      items: [{
        href: '/home-office-reference-number?edit',
        text: 'Change',
        visuallyHiddenText: 'Home Office reference number'
      }]
    }
  }, {
    key: { text: 'Name' },
    value: { html: 'Pedro Jimenez' },
    actions: { items: [{ href: '/name?edit', text: 'Change', visuallyHiddenText: 'Name' }] }
  }, {
    key: { text: 'Date of birth' },
    value: { html: '10 October 1980' },
    actions: { items: [{ href: '/date-birth?edit', text: 'Change', visuallyHiddenText: 'Date of birth' }] }
  }, {
    key: { text: 'Nationality' },
    value: { html: 'Austrian' },
    actions: { items: [{ href: '/nationality?edit', text: 'Change', visuallyHiddenText: 'Nationality' }] }
  }, {
    key: { text: 'Date letter received' },
    value: { html: '16 February 2020' },
    actions: {
      items: [{
        href: '/date-letter-received?edit',
        text: 'Change',
        visuallyHiddenText: 'Date letter received'
      }]
    }
  }, {
    key: { text: 'Address' },
    value: { html: '28 The Street, Ukraine, 2378' },
    actions: { items: [{ href: '/out-of-country-address?edit', text: 'Change', visuallyHiddenText: 'Address' }] }
  }, {
    key: { text: 'Contact details' },
    value: { html: 'pedro.jimenez@example.net<br>07123456789' },
    actions: { items: [{ href: '/contact-preferences?edit', text: 'Change', visuallyHiddenText: 'Contact details' }] }
  }, {
    key: { text: 'Sponsor' },
    value: { html: 'Yes' },
    actions: { items: [{ href: '/has-sponsor-or-non-legal-rep?edit', text: 'Change', visuallyHiddenText: 'Sponsor' }] }
  }, {
    key: { text: 'Sponsor\'s name' },
    value: { html: 'Frank Smith' },
    actions: { items: [{ href: '/sponsor-name?edit', text: 'Change', visuallyHiddenText: 'Sponsor\'s name' }] }
  }, {
    key: { text: 'Sponsor\'s address' },
    value: { html: '39 The Street,<br>Ashtead<br>United Kingdom<br>KT21 1AA' },
    actions: { items: [{ href: '/sponsor-address?edit', text: 'Change', visuallyHiddenText: 'Sponsor\'s address' }] }
  }, {
    key: { text: 'Sponsor\'s contact details' },
    value: { html: 'frank.smith@example.net<br>07177777777' },
    actions: {
      items: [{
        href: '/sponsor-contact-preferences?edit',
        text: 'Change',
        visuallyHiddenText: 'Sponsor\'s contact details'
      }]
    }
  }, {
    key: { text: 'Sponsor has access to information' },
    value: { html: 'Yes' },
    actions: {
      items: [{
        href: '/sponsor-authorisation?edit',
        text: 'Change',
        visuallyHiddenText: 'Sponsor has access to information'
      }]
    }
  }, {
    key: { text: 'Home Office decision letter' },
    value: { html: '<a class=\'govuk-link\' target=\'_blank\' rel=\'noopener noreferrer\' href=\'/view/document/anId\'>name</a>' },
    actions: {
      items: [{
        href: '/home-office-upload-decision-letter?edit',
        text: 'Change',
        visuallyHiddenText: 'Home Office decision letter'
      }]
    }
  }, {
    key: { text: 'Decision Type' },
    value: { html: 'Decision with a hearing' },
    actions: { items: [{ href: '/decision-type', text: 'Change', visuallyHiddenText: 'Decision Type' }] }
  }];
}

describe('createSummaryRowsFrom', () => {
  let req: Partial<Request>;
  let sandbox: sinon.SinonSandbox;
  beforeEach(() => {
    sandbox = sinon.createSandbox();
    req = {
      body: {},
      query: {},
      idam: {
        userDetails: {
          uid: 'idamUID'
        }
      },
      session: {
        appeal: createDummyAppealApplication()
      } as Partial<session.Session>
    } as Partial<Request>;
  });

  afterEach(() => {
    sandbox.restore();
  });

  it('should create rows', async () => {
    sandbox.stub(LaunchDarklyService.prototype, 'getVariation').withArgs(req as Request, FEATURE_FLAGS.CARD_PAYMENTS, false).resolves(false);
    const rows: any[] = await createSummaryRowsFrom(req as Request);

    expect(rows).to.deep.equal(getMockedSummaryRows());
  });

  it('should create rows when appeal is late', async () => {
    sandbox.stub(LaunchDarklyService.prototype, 'getVariation').withArgs(req as Request, FEATURE_FLAGS.CARD_PAYMENTS, false).resolves(false);
    req.session.appeal.application.isAppealLate = true;
    req.session.appeal.application.lateAppeal = {
      reason: 'The reason why I am late'
    };

    const rows: any[] = await createSummaryRowsFrom(req as Request);
    const appealLateRow = addSummaryRow('Reason for late appeal', [formatTextForCYA(req.session.appeal.application.lateAppeal.reason)], paths.appealStarted.appealLate);
    const mockedRows: SummaryRow[] = getMockedSummaryRows();
    mockedRows.push(appealLateRow);
    expect(rows).to.deep.equal(mockedRows);
  });

  it('should create rows when appeal is late with evidence', async () => {
    sandbox.stub(LaunchDarklyService.prototype, 'getVariation').withArgs(req as Request, FEATURE_FLAGS.CARD_PAYMENTS, false).resolves(false);
    req.session.appeal.application.isAppealLate = true;
    req.session.appeal.application.lateAppeal = {
      reason: 'The reason why I am late',
      evidence: {
        fileId: 'fileId',
        name: 'filename'
      }
    };

    const rows: any[] = await createSummaryRowsFrom(req as Request);
    const appealLateRow = addSummaryRow('Reason for late appeal', [formatTextForCYA(req.session.appeal.application.lateAppeal.reason), '<p class=\"govuk-!-font-weight-bold\">Supporting evidence</p><a class=\'govuk-link\' target=\'_blank\' rel=\'noopener noreferrer\' href=\'/view/document/fileId\'>filename</a>'], paths.appealStarted.appealLate);
    const mockedRows: SummaryRow[] = getMockedSummaryRows();
    mockedRows.push(appealLateRow);
    expect(rows).to.deep.equal(mockedRows);
  });

  it('should create rows when appeal type is deprivation payments flag is ON', async () => {
    sandbox.stub(LaunchDarklyService.prototype, 'getVariation').withArgs(req as Request, FEATURE_FLAGS.CARD_PAYMENTS, false).resolves(true);
    req.session.appeal.application.rpDcAppealHearingOption = 'decisionWithHearing';
    req.session.appeal.application.appealType = 'deprivation';

    const rows: any[] = await createSummaryRowsFrom(req as Request);
    const mockedRows: SummaryRow[] = getMockedSummaryRowsPayment('deprivation');

    expect(rows).to.deep.equal(mockedRows);
  });

  it('should create rows when payments flag is ON', async () => {
    sandbox.stub(LaunchDarklyService.prototype, 'getVariation').withArgs(req as Request, FEATURE_FLAGS.CARD_PAYMENTS, false).resolves(true);
    req.session.appeal.application.decisionHearingFeeOption = 'decisionWithHearing';

    const rows: any[] = await createSummaryRowsFrom(req as Request);
    const decisionType = addSummaryRow(i18n.pages.checkYourAnswers.decisionType, [i18n.pages.checkYourAnswers['decisionWithHearing']], paths.appealStarted.decisionType);
    const mockedRows: SummaryRow[] = getMockedSummaryRows();
    mockedRows.push(decisionType);
    expect(rows).to.deep.equal(mockedRows);
  });

  it('should create rows when paynow and payments flag is ON', async () => {
    sandbox.stub(LaunchDarklyService.prototype, 'getVariation').withArgs(req as Request, FEATURE_FLAGS.CARD_PAYMENTS, false).resolves(true);
    req.session.appeal.application.decisionHearingFeeOption = 'decisionWithHearing';
    req.session.appeal.paAppealTypeAipPaymentOption = 'payNow';

    const rows: any[] = await createSummaryRowsFrom(req as Request);
    const decisionType = addSummaryRow(i18n.pages.checkYourAnswers.decisionType, [i18n.pages.checkYourAnswers['decisionWithHearing']], paths.appealStarted.decisionType);
    const paymentType = addSummaryRow(i18n.pages.checkYourAnswers.rowTitles.paymentType, [i18n.pages.checkYourAnswers['payNow']], `${paths.appealStarted.payNow}?edit`);
    const mockedRows: SummaryRow[] = getMockedSummaryRows();
    mockedRows.push(decisionType);
    mockedRows.push(paymentType);
    expect(rows).to.deep.equal(mockedRows);
  });

  it('should create fee rows when fee support values are present and dlrm set aside enabled', async () => {
    sandbox.stub(LaunchDarklyService.prototype, 'getVariation').withArgs(req as Request, FEATURE_FLAGS.DLRM_FEE_REMISSION_FEATURE_FLAG, false).resolves(true);
    req.session.appeal.application.remissionOption = 'asylumSupportFromHo';
    req.session.appeal.application.asylumSupportRefNumber = 'refNumber';
    req.session.appeal.application.helpWithFeesRefNumber = 'HWF12345';
    req.session.appeal.application.localAuthorityLetters = [{ fileId: 'fileId', name: 'filename' }];
    const editParameter = '?edit';
    const fileLine = `<a class='govuk-link' target='_blank' rel='noopener noreferrer' href='${paths.common.documentViewer}/fileId'>filename</a>`;

    const rows: any[] = await createSummaryRowsFrom(req as Request);
    const remissionOptionRow = addSummaryRow('Fee statement', ['I get asylum support from the Home Office'], paths.appealStarted.feeSupport + editParameter);
    const asylumSupportRefNumberRow = addSummaryRow('Asylum support reference number', ['refNumber'], paths.appealStarted.asylumSupport + editParameter);
    const helpWithFeesRefNumberRow = addSummaryRow('Help with fees reference number', ['HWF12345'], paths.appealStarted.helpWithFeesReferenceNumber + editParameter);
    const localAuthorityLettersRow = addSummaryRow('Local authority letter', [fileLine], paths.appealStarted.localAuthorityLetter + editParameter);
    const mockedRows: SummaryRow[] = getMockedSummaryRows();

    mockedRows.push(remissionOptionRow);
    mockedRows.push(asylumSupportRefNumberRow);
    mockedRows.push(helpWithFeesRefNumberRow);
    mockedRows.push(localAuthorityLettersRow);

    const helpWithFeesOptionTestData = [
      {
        input: 'wantToApply',
        expectedResponse: 'I want to apply for help with fees',
        description: 'wantToApply text'
      },
      {
        input: 'alreadyApplied',
        expectedResponse: 'I have already applied for help with fees',
        description: 'alreadyApplied text'
      },
      {
        input: 'willPayForAppeal',
        expectedResponse: 'I want to pay for the appeal now',
        description: 'willPayForAppeal text'
      }
    ];

    helpWithFeesOptionTestData.forEach(({ input, expectedResponse, description }) => {
      it(`should be ${description}`, () => {
        req.session.appeal.application.helpWithFeesOption = input;
        const helpWithFeesRow = addSummaryRow('Help with fees', [expectedResponse], paths.appealStarted.helpWithFees + editParameter);
        mockedRows.push(helpWithFeesRow);
        expect(rows).to.deep.equal(mockedRows);
        mockedRows.pop();
      });
    });
  });

  it('should create deportation order rows', async () => {
    sandbox.stub(LaunchDarklyService.prototype, 'getVariation').withArgs(req as Request, FEATURE_FLAGS.DLRM_INTERNAL_FEATURE_FLAG, false).resolves(true);
    const editParameter = '?edit';
    const rows: any[] = await createSummaryRowsFrom(req as Request);

    const deportationOrderRow = {
      key: { text: 'Deportation order' },
      value: { html: 'Deportation order has not been made' },
      actions: { items: [{ href: '/deportation-order?edit', text: 'Change' }] }
    };

    const mockedRows: SummaryRow[] = getMockedSummaryRows().splice(14, 0, deportationOrderRow);
    mockedRows.splice(1, 0, deportationOrderRow);

    const testData = [
      {
        input: 'Yes',
        expectedResponse: 'Deportation order has been made',
        description: 'Deportation order has been made'
      },
      {
        input: 'No',
        expectedResponse: 'Deportation order has not been made',
        description: 'Deportation order has not been made'
      }
    ];

    testData.forEach(({ input, expectedResponse, description }) => {
      it(`should be ${description}`, () => {
        req.session.appeal.application.deportationOrderOptions = input;
        const deportationRow = addSummaryRow('Deportation order', [expectedResponse], paths.appealStarted.deportationOrder + editParameter);
        mockedRows.push(deportationRow);
        expect(rows).to.deep.equal(mockedRows);
        mockedRows.pop();
      });
    });
  });

  it('should create NLR rows for hasNlr', async () => {
    sandbox.stub(LaunchDarklyService.prototype, 'getVariation').withArgs(req as Request, FEATURE_FLAGS.CARD_PAYMENTS, false).resolves(false);
    req.session.appeal.application.hasNonLegalRep = 'Yes';
    req.session.appeal.nlrDetails = {
      emailAddress: 'someEmail',
      givenNames: 'GivenNames',
      familyName: 'familyNames',
      phoneNumber: 'phoneNumber',
      addressUk: {
        line1: 'addressLine1',
        line2: 'addressLine2',
        city: 'city',
        postcode: 'postcode'
      },
      address: 'some address text \narea'
    };

    const rows: any[] = await createSummaryRowsFrom(req as Request);
    const minimisedRows = rows.map(object => {
      return { key: object.key, value: object.value };
    });
    expect(minimisedRows).to.deep.contain({
      'key': { 'text': i18n.pages.checkYourAnswers.rowTitles.hasNonLegalRep },
      'value': { 'html': 'Yes' }
    });
    expect(minimisedRows).to.deep.contain({
      'key': { 'text': i18n.pages.checkYourAnswers.rowTitles.nonLegalRepEmail },
      'value': { 'html': 'someEmail' }
    });
  });

  it('should create row for isSponsorSameAsNlr', async () => {
    sandbox.stub(LaunchDarklyService.prototype, 'getVariation').withArgs(req as Request, FEATURE_FLAGS.CARD_PAYMENTS, false).resolves(false);
    req.session.appeal.application.hasNonLegalRep = 'Yes';
    req.session.appeal.application.isSponsorSameAsNlr = 'Yes';

    const rows: any[] = await createSummaryRowsFrom(req as Request);
    const minimisedRows = rows.map(object => {
      return { key: object.key, value: object.value };
    });
    expect(minimisedRows).to.deep.contain({
      'key': { 'text': i18n.pages.checkYourAnswers.rowTitles.isSponsorSameAsNlr },
      'value': { 'html': 'Yes' }
    });
  });

  it('should create NLR rows for No hasNlr', async () => {
    sandbox.stub(LaunchDarklyService.prototype, 'getVariation').withArgs(req as Request, FEATURE_FLAGS.CARD_PAYMENTS, false).resolves(false);
    req.session.appeal.application.hasNonLegalRep = 'No';
    req.session.appeal.nlrDetails = {emailAddress: 'someEmail'};

    const rows: any[] = await createSummaryRowsFrom(req as Request);
    const minimisedRows = rows.map(object => {
      return { key: object.key, value: object.value };
    });
    expect(minimisedRows).to.deep.contain({
      'key': { 'text': i18n.pages.checkYourAnswers.rowTitles.hasNonLegalRep },
      'value': { 'html': 'No' }
    });
    expect(minimisedRows).to.not.deep.contain({
      'key': { 'text': i18n.pages.checkYourAnswers.rowTitles.nonLegalRepEmail },
      'value': { 'html': 'someEmail' }
    });
  });
});

describe('Check and Send Controller', () => {
  let sandbox: sinon.SinonSandbox;
  let req: Partial<Request>;
  let res: Partial<Response>;
  let resRedirectSpy: SinonSpy;
  let renderStub: sinon.SinonStub;
  let submitStub: SinonStub;
  let validateStub: SinonStub;
  let initiatePaymentStub: SinonStub;
  let updateAppealService: Partial<UpdateAppealService>;
  let paymentService: Partial<PaymentService>;
  let next: sinon.SinonStub;
  const logger: Logger = new Logger();

  beforeEach(() => {
    sandbox = sinon.createSandbox();
    resRedirectSpy = sandbox.spy();
    submitStub = sandbox.stub().returns({
      state: 'appealSubmitted',
      case_data: { appealReferenceNumber: 'PA/1234567' }
    });
    validateStub = sandbox.stub().returns({
      status: 200,
      callbackErrors: []
    });
    initiatePaymentStub = sandbox.stub().resolves();
    req = {
      session: {
        appeal: {
          appealStatus: 'appealStarted',
          application: {}
        }
      } as any,
      cookies: {},
      idam: {
        userDetails: {}
      },
      params: {},
      app: {
        locals: {
          logger
        }
      } as any
    } as Partial<Request>;

    updateAppealService = {
      submitEventRefactored: submitStub,
      submitEventToCcd: validateStub,
      mapCcdCaseToAppeal: submitStub,
    };
    const statusHistories = [{
      status: 'Success',
      date_created: 'aDate'
    }];
    paymentService = {
      createPayment: sandbox.stub(),
      initiatePayment: initiatePaymentStub,
      getPaymentDetails: sandbox.stub().resolves(JSON.stringify({
        status: 'Success',
        status_histories: statusHistories
      })),
      getPaymentStatusByInternalReference: sandbox.stub().resolves(JSON.stringify({
        status: 'Success'
      }))
    } as Partial<PaymentService>;
    renderStub = sandbox.stub();

    res = {
      render: renderStub,
      send: sandbox.stub(),
      redirect: resRedirectSpy
    } as Partial<Response>;

    next = sandbox.stub();
  });

  afterEach(() => {
    sandbox.restore();
  });

  it('should setup the routes', () => {
    const routerGetStub: sinon.SinonStub = sandbox.stub(express.Router, 'get');
    const routerPOSTStub: sinon.SinonStub = sandbox.stub(express.Router, 'post');
    const middleware = [];

    setupCheckAndSendController(middleware, updateAppealService as UpdateAppealService, paymentService as PaymentService);
    expect(routerGetStub.calledWith(paths.appealStarted.checkAndSend, middleware)).to.equal(true);
    expect(routerGetStub.calledWith(paths.common.finishPayment, middleware)).to.equal(true);
    expect(routerGetStub.calledWith(paths.common.payLater, middleware)).to.equal(true);
    expect(routerPOSTStub.calledWith(paths.appealStarted.checkAndSend, middleware)).to.equal(true);
  });

  describe('getCheckAndSend', () => {

    it('should render check-and-send-page.njk and Payments flag is OFF', async () => {
      sandbox.stub(LaunchDarklyService.prototype, 'getVariation').withArgs(req as Request, FEATURE_FLAGS.CARD_PAYMENTS, false).resolves(false);
      req.session.appeal = createDummyAppealApplication();
      req.session.appeal.paAppealTypeAipPaymentOption = 'payNow';
      req.session.appeal.application.decisionHearingFeeOption = 'decisionWithHearing';
      req.session.appeal.feeWithHearing = '80';
      req.session.appeal.feeWithoutHearing = '140';
      await getCheckAndSend(paymentService as PaymentService)(req as Request, res as Response, next);
      expect(renderStub.calledOnce).to.equal(true);
      expectRenderedCalledOnceWithArgs(renderStub, 'appeal-application/check-and-send.njk', {
        summaryRows: sinon.match.any,
        previousPage: paths.appealStarted.taskList
      });
    });

    it('should render check-and-send-page.njk, pay now and decision with hearing applicationCheckAndSend with Payments flag is ON', async () => {
      sandbox.stub(LaunchDarklyService.prototype, 'getVariation').withArgs(req as Request, FEATURE_FLAGS.CARD_PAYMENTS, false).resolves(true);
      req.session.appeal = createDummyAppealApplication();
      req.session.appeal.paAppealTypeAipPaymentOption = 'payNow';
      req.session.appeal.application.decisionHearingFeeOption = 'decisionWithHearing';
      req.session.appeal.feeWithHearing = '80';
      req.session.appeal.feeWithoutHearing = '140';
      await getCheckAndSend(paymentService as PaymentService)(req as Request, res as Response, next);
      expect(renderStub.calledOnce).to.equal(true);
      expectRenderedCalledOnceWithArgs(renderStub, 'appeal-application/check-and-send.njk', {
        summaryRows: sinon.match.any,
        previousPage: paths.appealStarted.taskList,
        fee: '80',
        payNow: true
      });
    });

    it('should render check-and-send-page.njk, pay now and decision without hearing applicationCheckAndSend with Payments flag is ON', async () => {
      sandbox.stub(LaunchDarklyService.prototype, 'getVariation').withArgs(req as Request, FEATURE_FLAGS.CARD_PAYMENTS, false).resolves(true);
      req.session.appeal = createDummyAppealApplication();
      req.session.appeal.paymentReference = 'aReference';
      req.session.appeal.paAppealTypeAipPaymentOption = 'payNow';
      req.session.appeal.application.decisionHearingFeeOption = 'decisionWithoutHearing';
      req.session.appeal.feeWithHearing = '80';
      req.session.appeal.feeWithoutHearing = '140';

      await getCheckAndSend(paymentService as PaymentService)(req as Request, res as Response, next);
      expect(renderStub.calledOnce).to.equal(true);
      expectRenderedCalledOnceWithArgs(renderStub, 'appeal-application/check-and-send.njk', {
        summaryRows: sinon.match.any,
        previousPage: paths.appealStarted.taskList,
        fee: '140',
        appealPaid: true
      });
    });

    it('should render check-and-send-page.njk, pay now and decision without hearing applicationCheckAndSend with Payments flag is ON', async () => {
      sandbox.stub(LaunchDarklyService.prototype, 'getVariation').withArgs(req as Request, FEATURE_FLAGS.CARD_PAYMENTS, false).resolves(true);
      req.session.appeal = createDummyAppealApplication();
      req.session.appeal.paAppealTypeAipPaymentOption = 'payNow';
      req.session.appeal.application.decisionHearingFeeOption = 'decisionWithoutHearing';
      req.session.appeal.feeWithHearing = '80';
      req.session.appeal.feeWithoutHearing = '140';
      await getCheckAndSend(paymentService as PaymentService)(req as Request, res as Response, next);
      expect(renderStub.calledOnce).to.equal(true);
      expectRenderedCalledOnceWithArgs(renderStub, 'appeal-application/check-and-send.njk', {
        summaryRows: sinon.match.any,
        previousPage: paths.appealStarted.taskList,
        fee: '140',
        payNow: true
      });
    });

    it('should render check-and-send-page.njk, hasRemissionOption with appeal with remission and dlrmFeeRemissionFlag' +
      ' flag is ON', async () => {
      sandbox.stub(LaunchDarklyService.prototype, 'getVariation').withArgs(req as Request, FEATURE_FLAGS.DLRM_FEE_REMISSION_FEATURE_FLAG, false).resolves(true);
      req.session.appeal = createDummyAppealApplication();
      req.session.appeal.application.remissionOption = 'asylumSupportFromHo';
      await getCheckAndSend(paymentService as PaymentService)(req as Request, res as Response, next);
      expect(renderStub.calledOnce).to.equal(true);
      expectRenderedCalledOnceWithArgs(renderStub, 'appeal-application/check-and-send.njk', {
        summaryRows: sinon.match.any,
        previousPage: paths.appealStarted.taskList,
        dlrmFeeRemissionFlag: true,
        hasRemissionOption: true
      });
    });

    it('should render check-and-send-page.njk, dlrmFeeRemissionFlag with dlrmFeeRemissionFlag flag is ON', async () => {
      sandbox.stub(LaunchDarklyService.prototype, 'getVariation').withArgs(req as Request, FEATURE_FLAGS.DLRM_FEE_REMISSION_FEATURE_FLAG, false).resolves(true);
      req.session.appeal = createDummyAppealApplication();
      await getCheckAndSend(paymentService as PaymentService)(req as Request, res as Response, next);
      expect(renderStub.calledOnce).to.equal(true);
      expectRenderedCalledOnceWithArgs(renderStub, 'appeal-application/check-and-send.njk', {
        summaryRows: sinon.match.any,
        previousPage: paths.appealStarted.taskList,
        dlrmFeeRemissionFlag: true
      });
    });

    it('should catch exception and call next with the error', async () => {
      req.session.appeal = createDummyAppealApplication();
      const error = new Error('an error');
      res.render = sandbox.stub().throws(error);
      await getCheckAndSend(paymentService as PaymentService)(req as Request, res as Response, next);
      expect(next.calledOnceWith(error)).to.equal(true);
    });
  });

  describe('postCheckAndSend', () => {
    it('should fail validation when statement of truth not checked', async () => {
      sandbox.stub(LaunchDarklyService.prototype, 'getVariation').withArgs(req as Request, FEATURE_FLAGS.CARD_PAYMENTS, false).resolves(false);
      req.session.appeal = createDummyAppealApplication();
      req.body = { 'button': 'save-and-continue', 'data': [] };

      await postCheckAndSend(updateAppealService as UpdateAppealService, paymentService as PaymentService)(req as Request, res as Response, next);

      const expectedError = {
        statement: {
          href: '#statement',
          key: 'statement',
          text: 'Select if you believe the information you have given is true.'
        }
      };

      const summaryRows = getMockedSummaryRows();
      expect(renderStub.calledOnce).to.equal(true);
      expectRenderedCalledOnceWithArgs(renderStub, 'appeal-application/check-and-send.njk', {
        error: expectedError,
        errorList: Object.values(expectedError),
        summaryRows: summaryRows,
        previousPage: paths.appealStarted.taskList
      });
    });

    it('should fail validation and render error when 422 response', async () => {
      sandbox.stub(LaunchDarklyService.prototype, 'getVariation')
        .withArgs(req as Request, FEATURE_FLAGS.CARD_PAYMENTS, false).resolves(false)
        .withArgs(req as Request, FEATURE_FLAGS.DLRM_FEE_REMISSION_FEATURE_FLAG, false).resolves(false);
      req.session.appeal = createDummyAppealApplication();
      req.body = { statement: 'acceptance' };
      updateAppealService.submitEventToCcd = validateStub.returns({
        status: 422,
        callbackErrors: ['An error occurred: service client error', 'some other error here']
      });

      const expectedError = {
        error1: {
          href: '#',
          key: '',
          text: 'An error occurred: service client error'
        },
        error2: {
          href: '#',
          key: '',
          text: i18n.validationErrors.hoDataNotMatchingOnSubmit
        }
      };

      await postCheckAndSend(updateAppealService as UpdateAppealService, paymentService as PaymentService)(req as Request, res as Response, next);

      expect(resRedirectSpy.calledOnceWith(paths.appealSubmitted.confirmation)).to.equal(false);
      expect(submitStub.called).to.equal(false);

      expectRenderedCalledOnceWithArgs(renderStub, 'appeal-application/check-and-send.njk', {
        error: expectedError,
        errorList: Object.values(expectedError),
        summaryRows: sinon.match.any,
        previousPage: paths.appealStarted.taskList
      });
    });

    it('should render check-and-send-page.njk, error messages and payment details with Payments flag is ON', async () => {
      sandbox.stub(LaunchDarklyService.prototype, 'getVariation').withArgs(req as Request, FEATURE_FLAGS.CARD_PAYMENTS, false).resolves(true);
      req.session.appeal = createDummyAppealApplication();
      req.session.appeal.paAppealTypeAipPaymentOption = 'payNow';
      req.session.appeal.application.decisionHearingFeeOption = 'decisionWithHearing';
      req.session.appeal.feeWithHearing = '80';
      req.session.appeal.feeWithoutHearing = '140';
      req.body = { 'button': 'save-and-continue', 'data': [] };

      await postCheckAndSend(updateAppealService as UpdateAppealService, paymentService as PaymentService)(req as Request, res as Response, next);

      expect(renderStub.calledOnce).to.equal(true);
      expectRenderedCalledOnceWithArgs(renderStub, 'appeal-application/check-and-send.njk', {
        summaryRows: sinon.match.any,
        error: sinon.match.any,
        errorList: sinon.match.any,
        previousPage: paths.appealStarted.taskList,
        fee: req.session.appeal.feeWithHearing,
        payNow: true
      });
    });

    it('should submit application and redirect when accepted statement and clicked send', async () => {
      req.session.appeal = createDummyAppealApplication();
      req.body = { statement: 'acceptance' };
      updateAppealService.submitEventRefactored = submitStub.returns({
        appealStatus: 'appealSubmitted',
        appealReferenceNumber: 'PA/1234567'
      } as Appeal);
      await postCheckAndSend(updateAppealService as UpdateAppealService, paymentService as PaymentService)(req as Request, res as Response, next);

      expect(req.session.appeal.appealStatus).to.equal('appealSubmitted');
      expect(req.session.appeal.appealReferenceNumber).to.equal('PA/1234567');
      expect(resRedirectSpy.calledOnceWith(paths.appealSubmitted.confirmation)).to.equal(true);
    });

    it('should submit application and redirect if no payment needed', async () => {
      sandbox.stub(LaunchDarklyService.prototype, 'getVariation').withArgs(req as Request, FEATURE_FLAGS.CARD_PAYMENTS, false).resolves(true);
      req.session.appeal = createDummyAppealApplication();
      req.session.appeal.application.appealType = 'deprivation';
      req.body = { statement: 'acceptance' };
      await postCheckAndSend(updateAppealService as UpdateAppealService, paymentService as PaymentService)(req as Request, res as Response, next);

      expect(submitStub.called).to.equal(true);
      expect(req.session.refreshCasesList).to.equal(true);
      expect(resRedirectSpy.called).to.equal(true);
    });

    it('should not initiate payment for "protection" appeal type and payNow', async () => {
      sandbox.stub(LaunchDarklyService.prototype, 'getVariation').withArgs(req as Request, FEATURE_FLAGS.CARD_PAYMENTS, false).resolves(true);
      req.session.appeal = createDummyAppealApplication();
      req.session.appeal.paAppealTypeAipPaymentOption = 'payNow';
      req.session.appeal.application.decisionHearingFeeOption = 'decisionWithHearing';
      req.session.appeal.feeWithHearing = '144';
      req.body = { statement: 'acceptance' };
      await postCheckAndSend(updateAppealService as UpdateAppealService, paymentService as PaymentService)(req as Request, res as Response, next);

      expect(initiatePaymentStub.called).to.equal(false);
    });

    it('should submit appeal for "protection" appeal type and payLater', async () => {
      sandbox.stub(LaunchDarklyService.prototype, 'getVariation').withArgs(req as Request, FEATURE_FLAGS.CARD_PAYMENTS, false).resolves(true);
      req.session.appeal = createDummyAppealApplication();
      req.session.appeal.paAppealTypeAipPaymentOption = 'payLater';
      req.body = { statement: 'acceptance' };
      await postCheckAndSend(updateAppealService as UpdateAppealService, paymentService as PaymentService)(req as Request, res as Response, next);

      expect(submitStub.called).to.equal(true);
      expect(req.session.refreshCasesList).to.equal(true);
      expect(resRedirectSpy.called).to.equal(true);
    });

    it('should submit appeal for "protection" appeal type and payNow', async () => {
      sandbox.stub(LaunchDarklyService.prototype, 'getVariation').withArgs(req as Request, FEATURE_FLAGS.CARD_PAYMENTS, false).resolves(true);
      req.session.appeal = createDummyAppealApplication();
      req.session.appeal.paAppealTypeAipPaymentOption = 'payNow';
      req.body = { statement: 'acceptance' };
      await postCheckAndSend(updateAppealService as UpdateAppealService, paymentService as PaymentService)(req as Request, res as Response, next);

      expect(submitStub.called).to.equal(true);
      expect(req.session.refreshCasesList).to.equal(true);
      expect(resRedirectSpy.called).to.equal(true);
    });

    it('should first submit appeal for "protection" appeal type and payNow before initiating payment', async () => {
      sandbox.stub(LaunchDarklyService.prototype, 'getVariation').withArgs(req as Request, FEATURE_FLAGS.CARD_PAYMENTS, false).resolves(true);
      req.session.appeal = createDummyAppealApplication();
      req.session.appeal.paAppealTypeAipPaymentOption = 'payNow';
      req.body = { statement: 'acceptance' };
      await postCheckAndSend(updateAppealService as UpdateAppealService, paymentService as PaymentService)(req as Request, res as Response, next);

      expect(submitStub.called).to.equal(true);
      expect(req.session.refreshCasesList).to.equal(true);
    });

    it('should submit appeal for "euSettlementScheme"', async () => {
      sandbox.stub(LaunchDarklyService.prototype, 'getVariation').withArgs(req as Request, FEATURE_FLAGS.CARD_PAYMENTS, false).resolves(true);
      req.session.appeal = createDummyAppealApplication();
      req.session.appeal.application.appealType = 'euSettlementScheme';
      req.body = { statement: 'acceptance' };
      await postCheckAndSend(updateAppealService as UpdateAppealService, paymentService as PaymentService)(req as Request, res as Response, next);

      expect(submitStub.called).to.equal(true);
      expect(req.session.refreshCasesList).to.equal(true);
      expect(resRedirectSpy.called).to.equal(true);
    });

    it('should submit appeal for "refusalOfHumanRights"', async () => {
      sandbox.stub(LaunchDarklyService.prototype, 'getVariation').withArgs(req as Request, FEATURE_FLAGS.CARD_PAYMENTS, false).resolves(true);
      req.session.appeal = createDummyAppealApplication();
      req.session.appeal.application.appealType = 'refusalOfHumanRights';
      req.body = { statement: 'acceptance' };
      await postCheckAndSend(updateAppealService as UpdateAppealService, paymentService as PaymentService)(req as Request, res as Response, next);

      expect(submitStub.called).to.equal(true);
      expect(req.session.refreshCasesList).to.equal(true);
      expect(resRedirectSpy.called).to.equal(true);
    });

    it('should submit appeal for "refusalOfEu"', async () => {
      sandbox.stub(LaunchDarklyService.prototype, 'getVariation').withArgs(req as Request, FEATURE_FLAGS.CARD_PAYMENTS, false).resolves(true);
      req.session.appeal = createDummyAppealApplication();
      req.session.appeal.application.appealType = 'refusalOfEu';
      req.body = { statement: 'acceptance' };
      await postCheckAndSend(updateAppealService as UpdateAppealService, paymentService as PaymentService)(req as Request, res as Response, next);

      expect(submitStub.called).to.equal(true);
      expect(req.session.refreshCasesList).to.equal(true);
      expect(resRedirectSpy.called).to.equal(true);
    });

    it('should catch exception and call next with the error', async () => {
      req.session.appeal = createDummyAppealApplication();
      const error = new Error('an error');
      req.body = { statement: 'acceptance' };
      res.redirect = sandbox.stub().throws(error);
      updateAppealService.mapCcdCaseToAppeal = sandbox.stub().returns({
        appealStatus: 'appealSubmitted',
        appealReferenceNumber: 'PA/1234567'
      } as Appeal);
      await postCheckAndSend(updateAppealService as UpdateAppealService, paymentService as PaymentService)(req as Request, res as Response, next);
      expect(next.calledOnceWith(error)).to.equal(true);
    });
  });

  describe('getFinishPayment', () => {
    beforeEach(() => {
      sandbox.stub(LaunchDarklyService.prototype, 'getVariation').withArgs(req as Request, FEATURE_FLAGS.DLRM_REFUND_FEATURE_FLAG, false).resolves(true);
    });

    it('should finish a payment and redirect to confirmation', async () => {
      req.params.internalPaymentReference = 'aReference';
      updateAppealService.submitEventRefactored = submitStub.resolves({
        paymentStatus: 'Paid',
        paymentDate: 'aDate',
        isFeePaymentEnabled: 'Yes',
        application: {
          refundConfirmationApplied: false
        }
      } as Partial<Appeal>);

      await getFinishPayment(updateAppealService as UpdateAppealService, paymentService as PaymentService)(req as Request, res as Response, next);

      expect(req.session.appeal.paymentStatus).to.deep.equal('Paid');
      expect(req.session.appeal.paymentDate).to.deep.equal('aDate');
      expect(req.session.appeal.isFeePaymentEnabled).to.deep.equal('Yes');
      expect(req.session.appeal.application.refundConfirmationApplied).to.deep.equal(false);
      expect(resRedirectSpy.calledWith(paths.appealSubmitted.confirmation)).to.equal(true);
    });

    it('should finish a payment and redirect to confirmation pay later', async () => {
      req.params.internalPaymentReference = 'aReference';
      req.session.appeal.appealStatus = 'appealSubmitted';
      updateAppealService.submitEventRefactored = submitStub.resolves({
        paymentStatus: 'Paid',
        paymentDate: 'aDate',
        isFeePaymentEnabled: 'Yes',
        application: {
          refundConfirmationApplied: false
        }
      } as Partial<Appeal>);

      await getFinishPayment(updateAppealService as UpdateAppealService, paymentService as PaymentService)(req as Request, res as Response, next);

      expect(req.session.appeal.paymentStatus).to.deep.equal('Paid');
      expect(req.session.appeal.paymentDate).to.deep.equal('aDate');
      expect(req.session.appeal.isFeePaymentEnabled).to.deep.equal('Yes');
      expect(req.session.appeal.application.refundConfirmationApplied).to.deep.equal(false);
      expect(resRedirectSpy.calledWith(paths.common.confirmationPayment)).to.equal(true);
    });

    it('should redirect to check your answers page if payment has failed @finish', async () => {
      req.params.internalPaymentReference = 'aReference';
      paymentService.getPaymentStatusByInternalReference = sandbox.stub().resolves(JSON.stringify({ status: 'Failed' }));

      await getFinishPayment(updateAppealService as UpdateAppealService, paymentService as PaymentService)(req as Request, res as Response, next);

      expect(resRedirectSpy.calledWith(paths.appealStarted.checkAndSend)).to.equal(true);
    });

    it('should redirect to overview when payment status is unknown and appeal already submitted', async () => {
      req.params.internalPaymentReference = 'aReference';
      req.session.appeal.appealStatus = 'appealSubmitted';
      paymentService.getPaymentStatusByInternalReference = sandbox.stub().resolves(JSON.stringify({ status: 'Unknown' }));

      await getFinishPayment(updateAppealService as UpdateAppealService, paymentService as PaymentService)(req as Request, res as Response, next);

      expect(resRedirectSpy.calledWith(paths.common.overview)).to.equal(true);
    });

    it('should catch exception and call next with the error', async () => {
      const error = new Error('an error');
      req.params.internalPaymentReference = 'aReference';
      updateAppealService.submitEventRefactored = submitStub.throws(error);

      await getFinishPayment(updateAppealService as UpdateAppealService, paymentService as PaymentService)(req as Request, res as Response, next);

      expect(next.calledOnceWith(error)).to.equal(true);
    });

    it('should redirect to check and send when internalPaymentReference is missing', async () => {
      req.params.internalPaymentReference = undefined;

      await getFinishPayment(updateAppealService as UpdateAppealService, paymentService as PaymentService)(req as Request, res as Response, next);

      expect(resRedirectSpy.calledWith(paths.appealStarted.checkAndSend)).to.equal(true);
    });
  });

  describe('getPayLater', () => {
    beforeEach(() => {
      sandbox.stub(LaunchDarklyService.prototype, 'getVariation').withArgs(req as Request, FEATURE_FLAGS.CARD_PAYMENTS, false).resolves(true);
    });

    it('should init a later payment', async () => {
      req.session.appeal.application.decisionHearingFeeOption = 'decisionWithHearing';
      req.session.appeal.feeWithHearing = '144';
      req.session.appeal.feeCode = 'aCode';
      req.session.appeal.serviceRequestReference = 'existing-ref';
      await getPayLater(paymentService as PaymentService, false)(req as Request, res as Response, next);

      expect(initiatePaymentStub.called).to.equal(true);
    });

    it('should catch exception and redirect to overview with error', async () => {
      req.session.appeal.application.decisionHearingFeeOption = 'decisionWithHearing';
      req.session.appeal.feeWithHearing = '144';
      req.session.appeal.serviceRequestReference = 'existing-ref';
      const error = new Error('an error');
      paymentService.initiatePayment = initiatePaymentStub.throws(error);
      updateAppealService.submitEventRefactored = submitStub.throws(error);

      await getPayLater(paymentService as PaymentService, false)(req as Request, res as Response, next);

      expect(res.redirect.calledOnceWith('/appeal-overview?error=paymentInitiationFailed')).to.equal(true);
    });

    it('should generate service request if serviceRequestReference does not exist', async () => {
      req.session.appeal.application.decisionHearingFeeOption = 'decisionWithHearing';
      req.session.appeal.feeWithHearing = '144';
      req.session.appeal.feeCode = 'aCode';
      req.session.appeal.serviceRequestReference = undefined;
      const generateServiceRequestStub = sandbox.stub().resolves('generated-ref-123');
      paymentService.generateServiceRequest = generateServiceRequestStub;

      await getPayLater(paymentService as PaymentService, false)(req as Request, res as Response, next);

      expect(generateServiceRequestStub.called).to.equal(true);
      expect(initiatePaymentStub.called).to.equal(true);
    });

    it('should not generate service request if serviceRequestReference already exists', async () => {
      req.session.appeal.application.decisionHearingFeeOption = 'decisionWithHearing';
      req.session.appeal.feeWithHearing = '144';
      req.session.appeal.feeCode = 'aCode';
      req.session.appeal.serviceRequestReference = 'existing-ref-456';
      const generateServiceRequestStub = sandbox.stub().resolves('generated-ref-123');
      paymentService.generateServiceRequest = generateServiceRequestStub;

      await getPayLater(paymentService as PaymentService, false)(req as Request, res as Response, next);

      expect(generateServiceRequestStub.called).to.equal(false);
      expect(initiatePaymentStub.called).to.equal(true);
    });

    it('should redirect to overview with serviceRequestNotCreated error when service request generation fails', async () => {
      req.session.appeal.application.decisionHearingFeeOption = 'decisionWithHearing';
      req.session.appeal.feeWithHearing = '144';
      req.session.appeal.serviceRequestReference = undefined;
      const error = new Error('service request generation failed');
      const generateServiceRequestStub = sandbox.stub().throws(error);
      paymentService.generateServiceRequest = generateServiceRequestStub;

      await getPayLater(paymentService as PaymentService, false)(req as Request, res as Response, next);

      expect(res.redirect.calledOnceWith('/appeal-overview?error=serviceRequestNotCreated')).to.equal(true);
      expect(initiatePaymentStub.called).to.equal(false);
    });
  });
});
