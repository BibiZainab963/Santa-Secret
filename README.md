# Secret Santa, Sorted — Christmas Edition

A festive student-project prototype for private group Secret Santa, personal gift plans, external Amazon India gift search, and a 10-slot mystery-gift clue experience.

## What's new in this edition

- New custom Santa emblem and matching Christmas palette (pine green, cranberry red, warm ivory and champagne gold).
- Existing group flow retained: create/join groups, budgets, wishlists, private draw, recipient reveal, anonymous notes and gift progress.
- **Send gifts**: save a personal gift plan for a friend, with an optional note and product URL.
- **Amazon gift search**: opens Amazon India search in a new tab. The user selects an item and completes any purchase on Amazon itself. This is not an official Amazon API integration, affiliate link, checkout, order tracker or partnership.
- **Mystery gifts**: ten numbered slots; the slot-to-gift mapping changes every 30 minutes for all demo users. Selecting a slot shows only its clue, never the gift name.
- **Project-owner controls**: the first account registered on a fresh database is the demo project owner and can edit the ten hidden gift names and clues. Other accounts can only view clues. For an actual Amazon campaign, remove these student controls and let only Amazon-authorized administrators manage gifts.
- Beginner AWS migration guide in `AWS_BEGINNER_GUIDE.md`.

## Run locally

1. Install Node.js 18 or newer.
2. Extract this ZIP and open the `Secret_Santa_Sorted_Ultra` folder in VS Code.
3. Open a terminal in that folder and run `npm install`.
4. Copy `.env.example` to `.env`. Set a long random `JWT_SECRET` value.
5. Run `npm start`.
6. Visit `http://localhost:3000`.

The first account registered on a fresh local database becomes the demo project owner. Create a second account in a separate browser/incognito window to test the viewer experience.

## Test checklist

- Register two or three accounts.
- Create a group with one account; join with the invite code from another.
- Add wishlist ideas; run the draw with at least two group members.
- Sign in separately as each member and reveal only that member's assignment.
- Open **Send gifts**, save a gift plan, and test Amazon search with a harmless search phrase.
- Open **Mystery gifts**, select different numbered slots, and verify that only clues appear.
- Sign in as the first account and update a slot in the project-owner controls.

## Important limitations — read before public use

This is a learning/demo prototype, not a production commerce platform and not an official Amazon product. It does not place Amazon orders, accept payments, access customer/order data, arrange deliveries, or guarantee a physical mystery gift. Amazon may require formal approval, security review, brand permission, and use of its approved APIs/partner programs for any real integration. Do not use Amazon logos or imply endorsement without permission.

The demo stores user and gift-plan data in `data/db.json`; it is not suitable for multiple production servers, real customer data, or sensitive delivery details. Mystery-gift clues are sample text until the project owner replaces them. The 30-minute reshuffle is a server-side demo feature, not an audited prize-draw system. Do not collect payment card details, home addresses, or real account passwords in this prototype.

## Suggested AWS production architecture

- AWS Amplify Hosting: frontend hosting.
- Amazon Cognito: managed sign-up/sign-in.
- Amazon API Gateway: HTTPS API endpoints.
- AWS Lambda: group, draw, gift-plan and mystery-slot business logic.
- Amazon DynamoDB: persistent users, groups, memberships, assignments, gifts and audit records.
- Amazon S3: optional approved images/assets.
- Amazon CloudWatch: logs and alarms.
- AWS Budgets: spending alerts.

AWS services are not configured by this ZIP. Creating an AWS account or deploying resources can incur charges; free-tier eligibility and credits vary. Read `AWS_BEGINNER_GUIDE.md` before creating anything.


## Important behavior in this update

- The group creator sees **Start Draw 🎁** once the group has at least two members.
- The Christmas poster you supplied is used as the app logo and shared background artwork. The second supplied photo is used in the mystery-gift section.
- Recipient wishlist links are clickable external links. Add an Amazon product URL to a wishlist item to let the assigned Secret Santa open that product on Amazon.
- Mystery-gift unlock uses an honest-user confirmation only. It is not proof of an Amazon order. Real order verification and Amazon-supplied mystery gifts require an approved Amazon integration/contract; this app cannot create Amazon orders or cause Amazon to include a gift.
