@query-management
Feature: Query management

  Scenario: View messages
    Given I have logged in as an appellant with email "appealWithQueries@example.com"
    And I see "Send a message" link
    And I see "View messages" link
    And I should see the new message banner
    And I check page accessibility

    When I click "View messages" link
    Then I see "View messages" in title
    And I should not see the new message banner
    And I should see the table with caption "Messages from you" with 5 rows
    And I should see "Messages from you" table row 1 with values "Some unresponded message subject", "You", "11 November 2026", "You", "11 November 2026", "Awaiting response"
    And I should see "Messages from you" table row 2 with values "Query that has been closed", "You", "11 November 2026", "The Tribunal", "11 November 2026", "Closed"
    And I should see "Messages from you" table row 3 with values "Query from old representative that has been responded to", "Previous representative", "11 November 2026", "The Tribunal", "11 November 2026", "Tribunal has responded"
    And I should see "Messages from you" table row 4 with values "Query that has been followed up", "You", "11 November 2026", "You", "11 November 2026", "Awaiting response"
    And I should see "Messages from you" table row 5 with values "Query that has been requested to close", "You", "11 November 2026", "You", "11 November 2026", "Awaiting response to closure request"
    And I check page accessibility

    When I click "Messages from you" table row 1 link
    Then I see "View message" in title
    And I see 1 query card
    And I see query card 1 with title "Your original message", subject "Some unresponded message subject", details "Some unresponded query details", attachments "Evidence_File.png", hearingRelated "No", hearing date "", sent by "You", sent on "11 November 2026"
    And I see the reviewing message text
    And I dont see the responded text
    And I dont see the closed text
    And I dont see the send response text
    And I dont see the reviewing response text
    And I dont see the close query request button
    And I dont see the follow up button
    And I dont see the respond button
    And I check page accessibility

    When I click the back button
    When I click "Messages from you" table row 2 link
    Then I see "View message" in title
    And I see 2 query cards
    And I see query card 1 with title "Your original message", subject "Query that has been closed", details "Some query that has been closed", attachments "No documents attached", hearingRelated "No", hearing date "", sent by "You", sent on "11 November 2026"
    And I see query card 2 with title "Tribunal response", subject "", details "Reason to close this message", attachments "No documents attached", hearingRelated "", hearing date "", sent by "The Tribunal", sent on "11 November 2026"
    And I dont see the reviewing message text
    And I dont see the responded text
    And I see the closed text
    And I dont see the send response text
    And I dont see the reviewing response text
    And I dont see the close query request button
    And I dont see the follow up button
    And I dont see the respond button
    And I check page accessibility

    When I click the back button
    When I click "Messages from you" table row 3 link
    Then I see "View message" in title
    And I see 2 query cards
    And I see query card 1 with title "Your original message", subject "Query from old representative that has been responded to", details "Some query that has been responded to", attachments "No documents attached", hearingRelated "Yes", hearing date "01 January 2027", sent by "Previous representative", sent on "11 November 2026"
    And I see query card 2 with title "Tribunal response", subject "", details "Some response to the query", attachments "No documents attached", hearingRelated "", hearing date "", sent by "The Tribunal", sent on "11 November 2026"
    And I dont see the reviewing message text
    And I see the responded text
    And I dont see the closed text
    And I dont see the send response text
    And I dont see the reviewing response text
    And I see the close query request button
    And I see the follow up button
    And I dont see the respond button
    And I check page accessibility

    When I click the back button
    When I click "Messages from you" table row 4 link
    Then I see "View message" in title
    And I see 3 query cards
    And I see query card 1 with title "Your original message", subject "Query that has been followed up", details "Some query to follow up to details", attachments "No documents attached", hearingRelated "No", hearing date "", sent by "You", sent on "11 November 2026"
    And I see query card 2 with title "Tribunal response", subject "", details "Some response to the query", attachments "No documents attached", hearingRelated "", hearing date "", sent by "The Tribunal", sent on "11 November 2026"
    And I see query card 3 with title "Your follow-up message", subject "", details "Some follow up to the response", attachments "No documents attached", hearingRelated "", hearing date "", sent by "You", sent on "11 November 2026"
    And I see the reviewing message text
    And I dont see the responded text
    And I dont see the closed text
    And I dont see the send response text
    And I dont see the reviewing response text
    And I dont see the close query request button
    And I dont see the follow up button
    And I dont see the respond button
    And I check page accessibility

    When I click the back button
    When I click "Messages from you" table row 5 link
    Then I see "View message" in title
    And I see 3 query cards
    And I see query card 1 with title "Your original message", subject "Query that has been requested to close", details "Some query to request to close", attachments "No documents attached", hearingRelated "No", hearing date "", sent by "You", sent on "11 November 2026"
    And I see query card 2 with title "Tribunal response", subject "", details "Please close this via button below.", attachments "No documents attached", hearingRelated "", hearing date "", sent by "The Tribunal", sent on "11 November 2026"
    And I see query card 3 with title "Your closure request", subject "", details "Request for message closure. Some details of why I want to close this.", attachments "No documents attached", hearingRelated "", hearing date "", sent by "You", sent on "11 November 2026"
    And I see the reviewing message text
    And I dont see the responded text
    And I dont see the closed text
    And I dont see the send response text
    And I dont see the reviewing response text
    And I dont see the close query request button
    And I dont see the follow up button
    And I dont see the respond button
    And I check page accessibility

  Scenario: Common queries
    Given I have logged in as an appellant with email "appealWithQueries@example.com"
    And I see "Send a message" link
    And I see "View messages" link
    And I should see the new message banner
    And I check page accessibility

    When I click "Send a message" link
    Then I see "What do you want to do" in title
    And I see 8 common query options
    And I see the ask query option
    When I select option "I want an update on my appeal"
    And I click continue
    Then I see "I want an update on my appeal" in title
    And I see "Sign in to your appeal account to check your timeline and see if there are any actions in the" as a "p" element
    And I see "Before sending us a message, please:" as a "p" element
    And I see "Check your appeal timeline for recent updates." as a "li" element
    And I see "Check your emails and letters from the Tribunal." as a "li" element
    And I see "Check if you have been given a hearing date." as a "li" element
    And I see "Check if a decision has been issued." as a "li" element
    And I see "For information about the appeal process, visit GOV.UK:" as a "p" element
    And I see "Appeal against a visa or immigration decision" as a "a" element
    And I see "If there's a hearing" as a "a" element
    And I see "Get a decision" as a "a" element
    And I see "Please note:" as a "strong" element
    And I see "The Tribunal will contact you if any action is required." as a "li" element
    And I see "If a hearing has been arranged, you will receive the details by email or letter." as a "li" element
    And I see "A decision is not usually available immediately after a hearing." as a "li" element
    And I see "Decision times vary depending on the circumstances of each appeal." as a "li" element
    And I see "Send us a message" as a "strong" element
    And I see "If you still need help, tell us what update you are looking for." as a "p" element
    And I see the anything else section
    And I check page accessibility

    When I click the back button
    When I select option "I need help with a non-legal representative"
    And I click continue
    Then I see "I need help with a non-legal representative" in title
    And I see "Use this option if your question is about someone helping you with your appeal who is not a legal representative." as a "p" element
    And I see "Before sending us a message, please:" as a "strong" element
    And I see "Check that the person helping you has created an account." as a "li" element
    And I see "Ask them to check their email inbox and junk folder." as a "li" element
    And I see "Check that the email address you provided is correct." as a "li" element
    And I see "Please note" as a "strong" element
    And I see "You can add or remove a non-legal representative during your appeal." as a "li" element
    And I see "You remain responsible for your appeal." as a "li" element
    And I see "Both you and your non-legal representative may receive updates about the appeal." as a "li" element
    And I see "Send us a message" as a "strong" element
    And I see "Tell us what help you need and provide any relevant details." as a "p" element
    And I see the anything else section
    And I check page accessibility


    When I click the back button
    When I select option "I need help with evidence or documents"
    And I click continue
    Then I see "I need help with evidence or documents" in title
    And I see "Use this option if your question is about documents or evidence for your appeal." as a "p" element
    And I see "Before sending a message, please:" as a "strong" element
    And I see "Make sure your document is in a supported format." as a "li" element
    And I see "Check that the document uploaded successfully using ‘view documents’ link." as a "li" element
    And I see "Try uploading the document again." as a "li" element
    And I see "Try using a different browser if you are experiencing problems." as a "li" element
    And I see "Please note" as a "strong" element
    And I see "Upload documents through your online appeal account using the" as a "li" element
    And I see "Keep a copy of any documents you submit." as a "li" element
    And I see "Large files may take longer to upload." as a "li" element
    And I see "Send us a message" as a "strong" element
    And I see "If you still need help, send us a message and tell us what problem you are having with your documents." as a "p" element
    And I see the anything else section
    And I check page accessibility

    When I click the back button
    When I select option "I need help with a legal representative"
    And I click continue
    Then I see "I need help with a legal representative" in title
    And I see "Use this option if your question is about a legal representative." as a "p" element
    And I see "Examples include:" as a "strong" element
    And I see "Appointing a legal representative." as a "li" element
    And I see "Find legal advice and information: Going to court - GOV.UK" as a "a" element
    And I see "Your legal representative no longer acting for you." as a "li" element
    And I see "Managing your appeal yourself." as a "li" element
    And I see "For information about the appeal process, visit GOV.UK:" as a "p" element
    And I see "Find legal advice and information: Overview - GOV.UK" as a "a" element
    And I see "Please note:" as a "strong" element
    And I see "You can continue your appeal without a legal representative." as a "li" element
    And I see "Represent yourself in court: Overview - GOV.UK" as a "a" element
    And I see "If your legal representative stops acting for you, make sure your contact details are up to date." as a "li" element
    And I see "If you appoint a new legal representative, they may need a share code to access your appeal." as a "li" element
    And I see "Send us a message" as a "strong" element
    And I see "If you still need help, send us a message and tell us what help you need with your legal representative." as a "p" element
    And I see the anything else section
    And I check page accessibility

    When I click the back button
    When I select option "I want to make a request about my appeal"
    And I click continue
    Then I see "I want to make a request about my appeal" in title
    And I see "You can make a request about your appeal through your online appeal account by clicking ‘ask for something else’ link." as a "p" element
    And I see "Examples include:" as a "strong" element
    And I see "Asking for more time." as a "li" element
    And I see "Requesting a change to a hearing date." as a "li" element
    And I see "Asking for your appeal to be treated urgently." as a "li" element
    And I see "Before sending a message, please:" as a "strong" element
    And I see "Explain what you are requesting." as a "li" element
    And I see "Explain why you are making the request." as a "li" element
    And I see "Upload any supporting evidence." as a "li" element
    And I see "Please note:" as a "strong" element
    And I see "Each request is considered on its own circumstances." as a "li" element
    And I see "Sending a request does not mean it will be approved." as a "li" element
    And I see "We may ask you for further information before a decision is made." as a "li" element
    And I see "Send us a message" as a "strong" element
    And I see "If you still need help, send us a message and explain what you would like us to consider." as a "p" element
    And I see the anything else section
    And I check page accessibility

    When I click the back button
    When I select option "I need help finding my share code"
    And I click continue
    Then I see "I need help finding my share code" in title
    And I see "Get help with how you can find your share code." as a "p" element
    And I see "Before sending us a message, please:" as a "strong" element
    And I see "Check whether you can find your share code through the Home Office service." as a "li" element
    And I see "Please note that the Tribunal does not hold information about your share code." as a "li" element
    And I see "Please contact the Home Office to:" as a "strong" element
    And I see "View and prove your immigration status." as a "li" element
    And I see "Get a share code." as a "li" element
    And I see "Get help accessing your eVisa." as a "li" element
    And I see "Use the GOV.UK service:" as a "p" element
    And I see "https://www.gov.uk/view-prove-immigration-status" as a "a" element
    And I see "If you need further help, contact the Home Office on" as a "p" element
    And I see "0300 790 6268." as a "strong" element
    And I see "Send us a message" as a "strong" element
    And I see "If you still need help, send us a message and tell us how we can help." as a "p" element
    And I see the anything else section
    And I check page accessibility

  Scenario: Send a message
    Given I have logged in as an appellant with email "appealWithQueries@example.com"
    And I see "Send a message" link
    And I see "View messages" link
    And I should see the new message banner

    When I click "Send a message" link
    Then I see "What do you want to do" in title
    When I select option "Send a message to the Tribunal"
    And I click continue

    Then I see "Message sharing permission" in title
    And I see the message sharing permission page content
    And I check page accessibility

    When I click continue
    Then I should see error "Select the checkbox if you agree that your message can be shared with the other party"
    And I check page accessibility

    When I check the agreement
    And I click continue

    Then I see "Send a message" in title
    And I see the Send a message page content
    And I see 0 files uploaded
    And I check page accessibility

    When I click continue
    Then I should see error "Please enter a message subject"
    Then I should see error "Please enter message details"
    Then I should see error "Please select Yes if this message is related to a hearing"
    And I check page accessibility

    When I enter "Some subject" in the "Message subject" input
    And I enter "Some message details" in the "Message details" textarea
    And I select option "No"
    Then I should not see the date of hearing field
    And I check page accessibility
    And I select option "Yes"
    Then I should see the date of hearing field
    And I check page accessibility
    And I click continue
    Then I should not see error "Please enter a message subject"
    Then I should not see error "Please enter message details"
    Then I should not see error "Please select Yes if this message is related to a hearing"
    Then I should see error "Please enter the date of your hearing"
    And I check page accessibility

    When I enter "10" in the "Day" input
    And I click continue
    Then I should see error "Please enter the date of your hearing"
    And I check page accessibility

    When I enter "10" in the "Month" input
    And I click continue
    Then I should see error "Please enter the date of your hearing"
    And I check page accessibility

    When I enter "2000" in the "Year" input
    And I click continue
    Then I should not see error "Please enter the date of your hearing"
    Then I should see error "Your hearing date must be in the future"
    And I check page accessibility

    When I enter "3000" in the "Year" input
    And I click the "Upload" button
    Then I should not see error "Please enter the date of your hearing"
    Then I should not see error "Your hearing date must be in the future"
    Then I should see error "Select a file"
    And I check page accessibility

    When I upload a document too large
    Then I should see error "The selected file must be smaller than 0.001MB"
    And I check page accessibility

    When I upload a document invalid format
    Then I should see error "The selected file must be a .jpg, .jpeg, .bmp, .tif, .tiff, .png, .pdf, .txt, .doc, .dot, .docx, .dotx, .xls, .xlt, .xla, .xlsx, .xltx, .xlsb, .ppt, .pot, .pps, .ppa, .pptx, .potx, .ppsx, .rtf, .csv"
    And I check page accessibility

    When I upload a valid document
    Then I see 1 files uploaded

    When I upload a valid image document
    Then I see 2 files uploaded
    And I check page accessibility

    When I click continue
    Then I see "Check your answers" in title
    And I see "Some subject" for CYA row "Message subject" and change link present
    And I see "Some message details" for CYA row "Message details" and change link present
    And I see "Yes" for CYA row "Is this message related to a hearing?" and change link present
    And I see "10 October 3000" for CYA row "Date of hearing" and change link present
    And I see "valid-pdf-file.pdf [] valid-image-file.png" for CYA row "Supporting documents" and change link present
    And I check page accessibility

    When I click "Change" link
    Then I see "Send a message" in title

    And I delete document 1
    And I wait for 1 second
    When I select option "No"
    And I check page accessibility
    And I click continue
    Then I see "Check your answers" in title
    And I see "Some subject" for CYA row "Message subject" and change link present
    And I see "Some message details" for CYA row "Message details" and change link present
    And I see "No" for CYA row "Is this message related to a hearing?" and change link present
    And I dont see CYA row "Date of hearing"
    And I see "valid-image-file.png" for CYA row "Supporting documents" and change link present
    And I check page accessibility

    When I click "Confirm and send" button
    Then I should see the Sent message confirmation page
    And I check page accessibility

  Scenario: Follow up message
    Given I have logged in as an appellant with email "appealWithQueries@example.com"
    And I see "View messages" link

    When I click "View messages" link
    Then I see "View messages" in title
    And I should see the table with caption "Messages from you" with 5 rows
    And I should see "Messages from you" table row 3 have status "Tribunal has responded"

    When I click "Messages from you" table row 3 link
    Then I see "View message" in title
    And I see the follow up button
    When I click the "Send a follow-up message" button
    Then I see "Message sharing permission" in title
    And I see the message sharing permission page content
    And I check page accessibility

    When I click continue
    Then I should see error "Select the checkbox if you agree that your message can be shared with the other party"
    And I check page accessibility

    When I check the agreement
    And I click continue

    Then I see "Follow-up message" in title
    And I see the Follow-up message page content
    And I see 0 files uploaded
    And I check page accessibility

    When I click continue
    Then I should see error "Please enter message details"
    And I check page accessibility

    And I enter "Some message details" in the "Message details" textarea
    And I click the "Upload" button
    Then I should not see error "Please enter message details"
    Then I should see error "Select a file"
    And I check page accessibility

    When I upload a document too large
    Then I should see error "The selected file must be smaller than 0.001MB"
    And I check page accessibility

    When I upload a document invalid format
    Then I should see error "The selected file must be a .jpg, .jpeg, .bmp, .tif, .tiff, .png, .pdf, .txt, .doc, .dot, .docx, .dotx, .xls, .xlt, .xla, .xlsx, .xltx, .xlsb, .ppt, .pot, .pps, .ppa, .pptx, .potx, .ppsx, .rtf, .csv"
    And I check page accessibility

    When I upload a valid document
    Then I see 1 files uploaded
    And I check page accessibility

    When I click continue
    Then I see "Check your answers" in title
    And I see "Some message details" for CYA row "Message details" and change link present
    And I see "valid-pdf-file.pdf" for CYA row "Supporting documents" and change link present
    And I check page accessibility

    When I click "Change" link
    Then I see "Follow-up message" in title
    And I check page accessibility

    And I delete document 1
    And I wait for 1 second
    And I click continue
    Then I see "Check your answers" in title
    And I see "Some message details" for CYA row "Message details" and change link present
    And I dont see CYA row "Supporting documents"
    And I check page accessibility

    When I click "Confirm and send" button
    Then I should see the Sent message confirmation page
    And I check page accessibility

    When I click on the See your appeal progress link
    And I see "View messages" link

    When I click "View messages" link
    Then I see "View messages" in title
    And I should see "Messages from you" table row 3 have status "Awaiting response"

  Scenario: Request to close a query
    Given I have logged in as an appellant with email "appealWithQueries@example.com"
    And I see "View messages" link

    When I click "View messages" link
    Then I see "View messages" in title
    And I should see the table with caption "Messages from you" with 5 rows
    And I should see "Messages from you" table row 3 have status "Tribunal has responded"

    When I click "Messages from you" table row 3 link
    Then I see "View message" in title
    And I see the close query request button
    When I click the "Request to close this message" button

    Then I see "Message sharing permission" in title
    And I see the message sharing permission page content
    And I check page accessibility

    When I click continue
    Then I should see error "Select the checkbox if you agree that your message can be shared with the other party"
    And I check page accessibility

    When I check the agreement
    And I click continue

    Then I see "Request closure of message" in title
    And I see the Close query request page content
    And I see 0 files uploaded
    And I check page accessibility

    When I click continue
    Then I should see error "Please enter message details"
    And I check page accessibility

    And I enter "Some message details" in the "Why are you requesting closure of this message?" textarea
    And I click the "Upload" button
    Then I should not see error "Please enter message details"
    Then I should see error "Select a file"
    And I check page accessibility

    When I upload a document too large
    Then I should see error "The selected file must be smaller than 0.001MB"
    And I check page accessibility

    When I upload a document invalid format
    Then I should see error "The selected file must be a .jpg, .jpeg, .bmp, .tif, .tiff, .png, .pdf, .txt, .doc, .dot, .docx, .dotx, .xls, .xlt, .xla, .xlsx, .xltx, .xlsb, .ppt, .pot, .pps, .ppa, .pptx, .potx, .ppsx, .rtf, .csv"
    And I check page accessibility

    When I upload a valid document
    Then I see 1 files uploaded
    And I check page accessibility

    When I click continue
    Then I see "Check your answers" in title
    And I see "Some message details" for CYA row "Message details" and change link present
    And I see "valid-pdf-file.pdf" for CYA row "Supporting documents" and change link present
    And I check page accessibility

    When I click "Change" link
    Then I see "Request closure of message" in title
    And I check page accessibility

    And I delete document 1
    And I wait for 1 second
    And I click continue
    Then I see "Check your answers" in title
    And I see "Some message details" for CYA row "Message details" and change link present
    And I dont see CYA row "Supporting documents"
    And I check page accessibility

    When I click "Confirm and send" button
    Then I should see the Sent message confirmation page
    And I check page accessibility

    When I click on the See your appeal progress link
    And I see "View messages" link

    When I click "View messages" link
    Then I see "View messages" in title
    And I should see "Messages from you" table row 3 have status "Awaiting response to closure request"

