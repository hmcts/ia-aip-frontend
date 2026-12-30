module.exports = {
  queryManagement(I) {
    When(/^I should see the new message banner$/, async () => {
      await I.see('Important', 'div.govuk-notification-banner__header');
      await I.see('A new message is available to respond to in view messages.', 'div.govuk-notification-banner__content');
    });

    When(/^I should not see the new message banner$/, async () => {
      await I.dontSee('A new message is available to respond to in view messages.', 'div.govuk-notification-banner__content');
    });

    When(/^I should see the table with caption "([^"]*)" with ([0-9]+) rows?$/, async (caption: string, numberOfQueries: string) => {
      const table = locate('.govuk-table').withChild('caption').withText(caption);
      const num: number = Number.parseInt(numberOfQueries);
      const locator = table.find('tbody').find('tr.govuk-table__row');
      await I.seeNumberOfVisibleElements(locator, num);
    });

    When(/^I should see "([^"]*)" table row ([0-9]+) with values "([^"]*)", "([^"]*)", "([^"]*)", "([^"]*)", "([^"]*)", "([^"]*)"$/, async (
      caption: string,
      rowNumber: string,
      subject: string,
      sentBy: string,
      sentOn: string,
      lastUpdatedBy: string,
      lastUpdatedOn: string,
      status: string
    ) => {
      const table = locate('.govuk-table').withChild('caption').withText(caption);
      const num: number = Number.parseInt(rowNumber);
      const rowLocator: LocatorOrString = table.find('tbody > tr.govuk-table__row').at(num);
      await I.seeElement(rowLocator.withChild('td.govuk-table__cell').withText(subject));
      await I.seeElement(rowLocator.withChild('td.govuk-table__cell').withText(sentBy));
      await I.seeElement(rowLocator.withChild('td.govuk-table__cell').withText(sentOn));
      await I.seeElement(rowLocator.withChild('td.govuk-table__cell').withText(lastUpdatedBy));
      await I.seeElement(rowLocator.withChild('td.govuk-table__cell').withText(lastUpdatedOn));
      await I.seeElement(rowLocator.withChild('td.govuk-table__cell').withText(status));
    });

    When(/^I should see "([^"]*)" table row ([0-9]+) have status "([^"]*)"$/, async (
      caption: string,
      rowNumber: string,
      status: string
    ) => {
      const table = locate('.govuk-table').withChild('caption').withText(caption);
      const num: number = Number.parseInt(rowNumber);
      const rowLocator: LocatorOrString = table.find('tbody > tr.govuk-table__row').at(num);
      await I.seeElement(rowLocator.withChild('td.govuk-table__cell').withText(status));
    });

    When(/^I click "([^"]*)" table row ([0-9]+) link$/, async (caption: string, rowNumber: string) => {
      const table = locate('.govuk-table').withChild('caption').withText(caption);
      const num: number = Number.parseInt(rowNumber);
      const rowLocator: LocatorOrString = table.find('tbody > tr.govuk-table__row').at(num);
      await I.click(rowLocator.find('a'));
    });

    When(/^I delete document ([0-9]+)$/, async (rowNumber: string) => {
      const num: number = Number.parseInt(rowNumber);
      const rowLocator: LocatorOrString = locate('tbody > tr.govuk-table__row').at(num);
      await I.click(rowLocator.find('a').withText('Delete'));
    });

    When(/^I see ([0-9]+) query cards?$/, async (numberOfQueries: string) => {
      const num: number = Number.parseInt(numberOfQueries);
      await I.seeNumberOfVisibleElements('div.govuk-summary-card', num);
    });

    async function seeQueryCardItem(rowLocator: Locator, text: string) {
      if (text != '') {
        await I.seeElement(rowLocator.withDescendant('dd.govuk-summary-list__value').withText(text));
      }
    }

    When(/^I see query card ([0-9]+) with title "([^"]*)", subject "([^"]*)", details "([^"]*)", attachments "([^"]*)", hearingRelated "([^"]*)", hearing date "([^"]*)", sent by "([^"]*)", sent on "([^"]*)"$/, async (
      rowNumber: string,
      title: string,
      subject: string,
      details: string,
      attachments: string,
      hearingRelated: string,
      hearingDate: string,
      sentBy: string,
      sentOn: string
    ) => {
      const num: number = Number.parseInt(rowNumber);
      const rowLocator: LocatorOrString = locate('div.govuk-summary-card').at(num);
      await I.seeElement(rowLocator.withDescendant('h2.govuk-summary-card__title').withText(title));
      await seeQueryCardItem(rowLocator, subject);
      await seeQueryCardItem(rowLocator, details);
      await seeQueryCardItem(rowLocator, attachments);
      await seeQueryCardItem(rowLocator, hearingRelated);
      await seeQueryCardItem(rowLocator, hearingDate);
      await seeQueryCardItem(rowLocator, sentBy);
      await seeQueryCardItem(rowLocator, sentOn);
    });

    When(/^I (see|dont see) the reviewing message text$/, async (visible: string) => {
      if (visible === 'see') {
        await I.see('The Tribunal are reviewing the message');
        await I.see('Our team will read the message and try to respond by ');
        await I.see('. It may take longer than this.');
      } else {
        await I.dontSee('The Tribunal are reviewing the message');
        await I.dontSee('Our team will read the message and try to respond by ');
        await I.dontSee('. It may take longer than this.');
      }
    });

    When(/^I (see|dont see) the responded text$/, async (visible: string) => {
      if (visible === 'see') {
        await I.see('Send a follow-up message', 'h2.govuk-heading-m');
        await I.see('Only send follow-up messages related to the original message.', 'p.govuk-body');
        await I.see('Sending follow-up messages that are not related will delay the court\'s response.', 'p.govuk-body');
      } else {
        await I.dontSee('Send a follow-up message',);
        await I.dontSee('Only send follow-up messages related to the original message.');
        await I.dontSee('Sending follow-up messages that are not related will delay the court\'s response.');
      }
    });

    When(/^I (see|dont see) the closed text$/, async (visible: string) => {
      if (visible === 'see') {
        await I.see('This message has been closed by the Tribunal on ', 'strong.govuk-warning-text__text');
      } else {
        await I.dontSee('This message has been closed by the Tribunal on ');
      }
    });

    When(/^I (see|dont see) the reviewing response text$/, async (visible: string) => {
      if (visible === 'see') {
        await I.see('The Tribunal are reviewing the response', 'h2.govuk-heading-m');
        await I.see('Our team will read the response and will follow up if deemed necessary.', 'p.govuk-body');
      } else {
        await I.dontSee('The Tribunal are reviewing the response',);
        await I.dontSee('Our team will read the response and will follow up if deemed necessary.');
      }
    });

    When(/^I (see|dont see) the send response text$/, async (visible: string) => {
      if (visible === 'see') {
        await I.see('Send a response', 'h2.govuk-heading-m');
        await I.see('Only send responses related to the original message.', 'p.govuk-body');
        await I.see('If no response is needed, please send a closure request explaining why no response is required.', 'p.govuk-body');
      } else {
        await I.dontSee('Send a response',);
        await I.dontSee('Only send responses related to the original message.');
        await I.dontSee('If no response is needed, please send a closure request explaining why no response is required.');
      }
    });

    When(/^I (see|dont see) the close query request button$/, async (visible: string) => {
      if (visible === 'see') {
        await I.see('Request to close this message', 'a');
      } else {
        await I.dontSee('Request to close this message');
      }
    });

    When(/^I (see|dont see) the follow up button$/, async (visible: string) => {
      if (visible === 'see') {
        await I.see('Send a follow-up message', 'a');
      } else {
        await I.dontSee('Send a follow-up message');
      }
    });

    When(/^I (see|dont see) the respond button/, async (visible: string) => {
      if (visible === 'see') {
        await I.see('Send a response', 'a');
      } else {
        await I.dontSee('Send a response');
      }
    });

    When(/^I see ([0-9]+) common query options?$/, async (numberOfQueries: string) => {
      const num: number = Number.parseInt(numberOfQueries);
      //await I.seeNumberOfVisibleElements('input.govuk-radios__input', num + 1);
    });

    When('I see the ask query option', async () => {
      const div: Locator = locate('div.govuk-radios__item').withChild('label.govuk-radios__label').withText('Send a message to the Tribunal');
      await I.seeElement(div);
    });

    When(/^I select option "([^"]*)"$/, async (optionLabel: string) => {
      const locator: Locator = locate('div.govuk-radios__item').withChild('label.govuk-radios__label').withText(optionLabel);
      await I.seeElement(locator);
      await I.click(locator.find('input'));
    });

    When('I see the anything else section', async () => {
      await I.see('Anything else', 'h2.govuk-heading-m');
      await I.see('If you still need help, you can send a message.', 'p.govuk-body');
      await I.see('Return to appeal overview', 'a.govuk-button');
    });


    When('I see the message sharing permission page content', async () => {
      await I.see('Sharing your message with the Home Office', 'h2.govuk-heading-m');
      await I.see(
          'Messages you send to the Tribunal are normally shared with the Home Office.\nThis allows both parties to see information about your appeal.',
          'p.govuk-body'
      );

      await I.see('Asking not to share your message', 'h2.govuk-heading-m');
      await I.see(
          'If you do not want your message shared with the Home Office, you must have a valid reason.',
          'p.govuk-body'
      );

      await I.see('Valid reasons may include:', 'p.govuk-body');

      // Check the list items
      await I.see(
          'sharing your message could put you or someone else at risk.',
          'li'
      );
      await I.see(
          'your message contains private medical or personal information that you believe should not be shared.',
          'li'
      );
      await I.see(
          'your message contains information that you believe should only be seen by the Tribunal.',
          'li'
      );

      await I.see('Safety concerns:', 'li strong');
      await I.see('Sensitive personal information:', 'li strong');
      await I.see('Confidential information:', 'li strong');

      await I.see(
          'The Tribunal will decide whether your reason is valid and whether your message can be kept confidential.',
          'p.govuk-body'
      );

      await I.see('If you do not want your message shared, email', 'p.govuk-body');
      await I.seeElement('a[href="mailto:contactia@justice.gov.uk"]');

      await I.see('In your email, include:', 'p.govuk-body');

      await I.see('your full name', 'li');
      await I.see('your appeal reference number', 'li');
      await I.see('the message you want to send', 'li');
      await I.see(
          'why you do not want the message shared with the Home Office',
          'li'
      );

      await I.see('Confirm your message can be shared', 'h3.govuk-heading-s');
      await I.see(
          'Before continuing, you must confirm that you agree to your message being shared with the Home Office.',
          'p.govuk-body'
      );
      await I.see(
          'I understand that my message will be shared with the Home Office.',
          'label.govuk-label'
      );

      await I.see('Continue', 'button.govuk-button');
      await I.see('Cancel', 'a.cancel-button');
    });

    Then('I check the agreement', async () => {
      await I.click('I understand that my message will be shared with the Home Office.');
    });

    When('I see the Send a message page content', async () => {
      const subjectDivLocator = locate('div.govuk-form-group').withChild('label.govuk-label').withText('Message subject');
      await I.seeElement(subjectDivLocator);
      await I.see('The subject should be a summary of your message', subjectDivLocator.find('div.govuk-hint'));
      await I.seeElement(subjectDivLocator.find('input.govuk-input'));

      const detailsDivLocator = locate('div.govuk-form-group').withChild('label.govuk-label').withText('Message details');
      await I.seeElement(detailsDivLocator);
      await I.see('Include as many details as possible so case workers can respond to your message', detailsDivLocator.find('div.govuk-hint'));
      await I.seeElement(detailsDivLocator.find('textarea.govuk-textarea'));

      const hearingDivLocator = locate('div.govuk-form-group').withDescendant('legend.govuk-fieldset__legend').withText('Is this message related to a hearing?');
      await I.seeElement(hearingDivLocator);
      await I.see('Select Yes if this message is related to a hearing and provide the date of the hearing', hearingDivLocator.find('div.govuk-hint'));
      await I.seeElement(hearingDivLocator.find('label.govuk-radios__label').withText('Yes'));
      await I.seeElement(hearingDivLocator.find('label.govuk-radios__label').withText('No'));

      const uploadDivLocator = locate('div.govuk-inset-text').withChild('button.govuk-button').withText('Upload');
      await I.seeElement(uploadDivLocator);
      await I.see('Upload documents (optional)', uploadDivLocator.find('label'));
      await I.see('Only upload documents related to your message.\nTo upload documents to progress your claim, use the appropriate', uploadDivLocator.find('div.govuk-hint'));
      await I.seeElement(uploadDivLocator.find('input.govuk-file-upload'));
    });

    When(/^I see ([0-9]+) files? uploaded?$/, async (numberOfQueries: string) => {
      const num: number = Number.parseInt(numberOfQueries);
      await I.see((num < 2) ? 'Uploaded file' : 'Uploaded files', 'th.govuk-table__header');
      if (num === 0) {
        await I.see('No files uploaded', 'td.govuk-table__cell');
      }
      // await I.seeNumberOfVisibleElements('input.govuk-radios__input', num + 1);
    });

    When('I upload a valid document', async () => {
      await I.attachFile("input[type='file']", '/test/files/valid-pdf-file.pdf');
      await I.click('Upload');
    });

    When('I upload a valid image document', async () => {
      await I.attachFile("input[type='file']", '/test/files/valid-image-file.png');
      await I.click('Upload');
    });

    When('I upload a document too large', async () => {
      await I.attachFile("input[type='file']", '/test/files/invalid-file-too-big.png');
      await I.click('Upload');
    });

    When('I upload a document invalid format', async () => {
      await I.attachFile("input[type='file']", '/test/files/invalid-format-file.dat');
      await I.click('Upload');
    });

    When(/^I should (not see|see) the date of hearing field$/, async (visible: string) => {
      if (visible === 'not see') {
        await I.dontSee('For example, 31 05 2019');
      } else {
        await I.see('For example, 31 05 2019', 'div.govuk-hint');
        await I.seeElement('#day');
        await I.seeElement('#month');
        await I.seeElement('#year');
      }
    });

    When(/^I see "([^"]*)" for CYA row "([^"]*)" and change link (present|not present)$/, async (rowValue: string, rowTitle: string, changePresence: string) => {
      const cyaTableLocator: Locator = locate('dl.govuk-summary-list');
      const rowLocator: Locator = cyaTableLocator.find('div.govuk-summary-list__row').withChild('dt.govuk-summary-list__key').withText(rowTitle);
      await I.seeElement(rowLocator);
      const rowValueSplit: string[] = rowValue.split((' [] '));
      for (const text of rowValueSplit) {
        const element = rowLocator.find('dd.govuk-summary-list__value');
        await I.seeElement(element);
        await I.see(text, element);
      }
      const changeLinkLocator: Locator = rowLocator.find('dd.govuk-summary-list__actions').withChild('a.govuk-link').withText('Change');
      if (changePresence === 'present') {
        await I.seeElement(changeLinkLocator);
      } else {
        await I.dontSeeElement(changeLinkLocator);
      }
    });

    When(/^I dont see CYA row "([^"]*)"$/, async (rowTitle: string) => {
      const cyaTableLocator: Locator = locate('dl.govuk-summary-list');
      const rowLocator: Locator = cyaTableLocator.find('div.govuk-summary-list__row').withChild('dt.govuk-summary-list__key').withText(rowTitle);
      await I.dontSeeElement(rowLocator);
    });

    When('I should see the Sent message confirmation page', async () => {
      await I.see('Your message has been sent to the Tribunal', 'h1.govuk-panel__title');
      await I.see('What happens next', 'h2.govuk-heading-m');
      //await I.see('The tribunal will review your message.', 'li');
      await I.see('You will receive a  notification when the Tribunal has responded.', 'li');
      await I.see('See your appeal progress', 'a.govuk-button');
    });

    When('I see the Follow-up message page content', async () => {
      const detailsDivLocator = locate('div.govuk-form-group').withChild('label.govuk-label').withText('Message details');
      await I.seeElement(detailsDivLocator);
      await I.see('Include as many details as possible so case workers can respond to your message', detailsDivLocator.find('div.govuk-hint'));
      await I.seeElement(detailsDivLocator.find('textarea.govuk-textarea'));

      const uploadDivLocator = locate('div.govuk-inset-text').withChild('button.govuk-button').withText('Upload');
      await I.seeElement(uploadDivLocator);
      await I.see('Upload documents (optional)', uploadDivLocator.find('label'));
      await I.see('Only upload documents related to your message.\nTo upload documents to progress your claim, use the appropriate', uploadDivLocator.find('div.govuk-hint'));
      await I.seeElement(uploadDivLocator.find('input.govuk-file-upload'));
    });

    When('I see the Respond to message page content', async () => {
      const detailsDivLocator = locate('div.govuk-form-group').withChild('label.govuk-label').withText('Response details');
      await I.seeElement(detailsDivLocator);
      await I.see('Include as many details as possible so case workers can review your response', detailsDivLocator.find('div.govuk-hint'));
      await I.seeElement(detailsDivLocator.find('textarea.govuk-textarea'));

      const uploadDivLocator = locate('div.govuk-inset-text').withChild('button.govuk-button').withText('Upload');
      await I.seeElement(uploadDivLocator);
      await I.see('Upload documents (optional)', uploadDivLocator.find('label'));
      await I.see('Only upload documents related to your message.\nTo upload documents to progress your claim, use the appropriate', uploadDivLocator.find('div.govuk-hint'));
      await I.seeElement(uploadDivLocator.find('input.govuk-file-upload'));
    });

    When('I see the Close query request page content', async () => {
      const detailsDivLocator = locate('div.govuk-form-group').withChild('label.govuk-label').withText('Why are you requesting closure of this message?');
      await I.seeElement(detailsDivLocator);
      await I.see('If you choose to request close this message, the Tribunal will mark this message thread as closed if deemed suitable for closure and no further responses will be made', detailsDivLocator.find('div.govuk-hint'));
      await I.seeElement(detailsDivLocator.find('textarea.govuk-textarea'));

      const uploadDivLocator = locate('div.govuk-inset-text').withChild('button.govuk-button').withText('Upload');
      await I.seeElement(uploadDivLocator);
      await I.see('Upload documents (optional)', uploadDivLocator.find('label'));
      await I.see('Only upload documents related to your message.\nTo upload documents to progress your claim, use the appropriate', uploadDivLocator.find('div.govuk-hint'));
      await I.seeElement(uploadDivLocator.find('input.govuk-file-upload'));
    });
  }
};
