# AWS Beginner Guide — Secret Santa, Sorted

This is your first AWS project, so do it in stages. **Do not start by creating every AWS service.** First make the local app work, then deploy a small version, then migrate the backend safely.

## 1. What AWS is (simple explanation)

AWS (Amazon Web Services) is a collection of online computing services. Instead of keeping your app only on your laptop, you can host its website, run backend code, store information and manage sign-in using AWS. Your users can then access the app through a public web address.

A simple analogy:
- Amplify = the public shopfront/website.
- Cognito = the sign-in desk.
- API Gateway = the secure reception that accepts app requests.
- Lambda = workers that perform tasks when requested.
- DynamoDB = organized digital filing cabinets/database.
- S3 = storage for images and files.
- CloudWatch = monitoring and logs.
- AWS Budgets = spending alerts.

## 2. Which AWS services this project needs

| Service | What it does in this app |
|---|---|
| Amplify Hosting | Publishes the frontend and gives it a hosted URL. |
| Cognito | Registers users and manages sign-in securely. |
| API Gateway | Provides HTTPS routes used by the frontend. |
| Lambda | Runs create-group, join-group, wishlist, draw, gift-plan and mystery-clue logic. |
| DynamoDB | Stores users, groups, memberships, assignments, gift plans and mystery-gift entries. |
| S3 | Optional gift images and static uploads. |
| CloudWatch | Helps inspect errors and app activity. |
| AWS Budgets | Sends cost notifications. |

## 3. Step-by-step plan

### Stage A — Prepare locally (no AWS needed)

1. Install Node.js 18+ and VS Code.
2. Extract the ZIP.
3. Open the project folder in VS Code.
4. Open Terminal → New Terminal.
5. Run `npm install`.
6. Copy `.env.example` to `.env`; replace the development JWT secret with a long random value.
7. Run `npm start`.
8. Open `http://localhost:3000`.
9. Test registration, groups, private draw, wishlists, direct gift plans and mystery clues.

Do not upload `.env`, `data/db.json`, passwords, tokens or private user information to GitHub.

### Stage B — Create an AWS account carefully

1. Go to the official AWS website: https://aws.amazon.com/ and choose Create an AWS Account.
2. Use your own permitted email and accurate account details. If you are under 18, involve a parent/guardian and follow AWS account eligibility and payment rules.
3. AWS may ask for payment verification even when you intend to use free offers. Do not assume all services are free.
4. In the AWS Console, open **Billing and Cost Management → Budgets** and create a small monthly cost budget with email alerts before deploying resources.
5. Check the current Free Tier/credit terms shown in your account. Credits, eligible services, limits and expiry dates vary. Do not rely on old promotional amounts.
6. Never share root-account passwords, access keys, one-time codes or billing information.

Official information:
- AWS Free Tier: https://aws.amazon.com/free/
- AWS Budgets: https://docs.aws.amazon.com/cost-management/latest/userguide/budgets-managing-costs.html
- AWS Skill Builder: https://skillbuilder.aws/

### Stage C — Publish the frontend first

1. Put the frontend files (`public/index.html`, `public/styles.css`, `public/app.js`, and `public/assets`) in a GitHub repository.
2. In AWS Amplify, choose **Host web app** and connect the repository.
3. Select the branch and configure the build settings appropriate to a plain static frontend. The output folder is `public` if the repository is structured around the project root; follow the Amplify console's current instructions.
4. Deploy and test the generated URL.

Important: this only publishes the frontend. The current frontend calls `/api/...`, so it will not have working cloud data until the backend is deployed and its API base URL is configured.

### Stage D — Move backend functions to Lambda + API Gateway

Do this after the frontend deployment. Convert each existing Express route into a Lambda handler (or use a supported adapter for a temporary learning deployment). Create API Gateway routes for:
- authentication integration / current user
- groups: create, join, details, draw, my-assignment
- wishlists and anonymous notes
- individual gift plans
- mystery-gift slots and clue reveal

Use Cognito authorizers so protected routes require a valid signed-in user. Never trust a user ID supplied by the browser; derive the authenticated identity from the verified token. Keep Secret Santa assignments private: a user can retrieve only their own assignment, and no endpoint should return the complete assignment map to ordinary users or group organizers.

### Stage E — Replace JSON files with DynamoDB

Create separate tables or a carefully designed single-table model for:
- Users/Profile
- Groups and memberships
- Secret Santa assignments
- Wishlists and messages
- Direct gift plans
- Mystery gifts and audit history

Use conditional writes/transactions where two people could update the same group or claim the same resource. Store timestamps and validate all input on the server. Do not use the current `data/db.json` storage for a public deployment.

### Stage F — Connect frontend to the cloud API

1. Add a frontend configuration value for the API Gateway URL.
2. Replace local-demo auth with Cognito sign-in/sign-up flows.
3. Send Cognito access/id tokens only over HTTPS.
4. Test each API route with a test account before sharing the app.
5. Keep AWS secret keys out of browser JavaScript. Browser code must never contain long-lived AWS credentials.

### Stage G — Security and launch checklist

- Add authorization checks to every protected endpoint.
- Keep gift assignments and hidden gift names server-side.
- Restrict mystery-gift administration to a verified admin role; do not rely on a hidden button as security.
- Log admin changes and mystery-gift rotations without logging passwords or tokens.
- Add rate limits, input validation, backups, monitoring and a privacy notice.
- Set billing alerts and review actual usage regularly.
- Test on mobile and desktop.
- Do not collect card numbers or process payments yourself.

## 4. Amazon integration — what is realistic

The current **Open Amazon gift search** button simply opens an Amazon India search page in a new tab. The user chooses a product and completes checkout on Amazon. This is the safest first prototype.

It does **not** create an order, reserve a product, receive order status, arrange delivery, or add a free gift to a parcel. Those actions require official permission and approved Amazon systems/partner arrangements. A student cannot make Amazon add gifts to customers' deliveries just by writing app code. If Amazon ever adopts this idea, its authorized team would control product selection, campaign eligibility, stock, delivery rules and customer support.

## 5. Suggested build order

1. Finish and test the local prototype.
2. Publish frontend with Amplify.
3. Learn Cognito sign-in.
4. Move one API feature to Lambda + API Gateway.
5. Move data to DynamoDB.
6. Add the remaining features one at a time.
7. Run security, privacy and cost checks before public launch.

You can learn these services using AWS Skill Builder's beginner learning paths and hands-on workshops. Always check current pricing and free-tier terms before creating resources.
