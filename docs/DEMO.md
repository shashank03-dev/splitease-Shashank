# SplitEasy demo script

A five-minute walkthrough for a reviewer, mentor, or class presentation. The numbers are chosen so the expected result is easy to state out loud.

## Before the demo

1. Open the API health URL and wait for `200`:

   ```bash
   curl -i https://<your-render-service>.onrender.com/api/health
   ```

   Render's free plan can take 30–60 seconds to wake. Do this a minute before the demo so the first browser request is fast.

2. Open the client URL in a fresh private window.

3. Keep a second tab on the health URL and, if you want to prove the API call, open DevTools → Network and filter for `settlements`.

## Demo data

| Field | Value |
| --- | --- |
| Group name | `Goa Trip` |
| Members | `Aman`, `Riya`, `Karan` |
| Expense 1 | `Beach shack dinner`, `900`, paid by `Aman` |
| Expense 2 | `Scooter rental`, `300`, paid by `Riya` |

Expected ledger:

| Member | Paid | Equal share | Balance |
| --- | ---: | ---: | ---: |
| Aman | ₹900 | ₹400 | **+₹500** |
| Riya | ₹300 | ₹400 | **−₹100** |
| Karan | ₹0 | ₹400 | **−₹400** |

Expected Settle Up plan:

- Karan pays Aman ₹400
- Riya pays Aman ₹100

## Walkthrough

### 1. Register and open the dashboard (30 seconds)

- Register a fresh account, or log in with a demo account.
- Say: “Every group is private to this account. The API takes the owner from the JWT, never from the browser.”
- Point out the empty state and the **New group** action.

### 2. Create the group (30 seconds)

- Click **New group**.
- Enter `Goa Trip` and the three members.
- Create it and open the card.
- Say: “Member names are fixed at creation, and the group is limited to 2–6 people.”

### 3. Add the two expenses (60 seconds)

- Add `Beach shack dinner`, amount `900`, payer `Aman`.
- Add `Scooter rental`, amount `300`, payer `Riya`.
- Point at the summary: total ₹1,200, equal share ₹400, three members.
- Point at the balances: Aman is owed ₹500, Riya owes ₹100, Karan owes ₹400.
- Say: “The ledger preview is calculated locally so it updates instantly.”

### 4. Open Settle Up (60 seconds)

- Click the **Settle Up** tab.
- Show the payment list: Karan → Aman ₹400, Riya → Aman ₹100.
- Open DevTools → Network and show the `GET /api/groups/:id/settlements` request.
- Say: “This screen is not reusing the local preview. The API read the group's current members and expenses, calculated the plan in integer paise, and returned it. The client only renders the response.”
- Point out the note under the plan: the plan was calculated from two expenses and three members.

### 5. Prove recalculation (60 seconds)

- Go back to **Expenses**.
- Edit `Beach shack dinner` from `900` to `1200`.
- Return to **Settle Up**.
- New expected result: total ₹1,500, share ₹500, Aman +₹700, Riya −₹200, Karan −₹500.
- Payments: Karan → Aman ₹500, Riya → Aman ₹200.
- Say: “The expense hook bumped a version after the write, and the settlement hook refetched. There is no stale client-side plan on this tab.”

### 6. Delete and show the empty plan (30 seconds)

- Delete both expenses.
- Open **Settle Up** again.
- Show `All settled! Everyone is even.` and zero payments.
- Say: “The server handles the no-expense case without crashing.”

### 7. Close with the checks (30 seconds)

- Mention the test suites:

  ```bash
  cd client && npm test
  cd server && npm test
  ```

- Mention the health endpoint and the restricted CORS allowlist.
- Mention that the API returns `404` for another user's group, not `403`, so it does not leak existence.

## API-only demo

If the UI cannot be shown, run the same story against the API. Register first and keep the token in a shell variable.

```bash
API=https://<your-render-service>.onrender.com/api

# Register and capture the token.
TOKEN=$(curl -s -X POST "$API/auth/register" \
  -H "Content-Type: application/json" \
  -d '{"name":"Demo User","email":"demo-'$(date +%s)'@example.com","password":"StrongPass123!"}' \
  | node -pe 'JSON.parse(require("fs").readFileSync(0,"utf8")).data.token')

# Create the group.
GROUP_ID=$(curl -s -X POST "$API/groups" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"name":"Goa Trip","members":["Aman","Riya","Karan"]}' \
  | node -pe 'JSON.parse(require("fs").readFileSync(0,"utf8")).data.group._id')

# Add the two expenses.
curl -s -X POST "$API/groups/$GROUP_ID/expenses" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"description":"Beach shack dinner","amount":900,"paidBy":"Aman"}'

curl -s -X POST "$API/groups/$GROUP_ID/expenses" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"description":"Scooter rental","amount":300,"paidBy":"Riya"}'

# Show the server-calculated plan.
curl -s "$API/groups/$GROUP_ID/settlements" \
  -H "Authorization: Bearer $TOKEN"
```

Expected highlights in the final response:

- `totalExpenses: 1200`
- `sharePerPerson: 400`
- Aman `balance: 500`, Riya `balance: -100`, Karan `balance: -400`
- settlements: Karan → Aman `400`, Riya → Aman `100`

## Cleanup

Delete the demo group from the dashboard. The API removes its expenses in the same request. Demo accounts remain because there is no delete-user endpoint.

## Troubleshooting

| Symptom | Likely cause | Fix |
| --- | --- | --- |
| First request times out | Render free instance is asleep | Open `/api/health`, wait for `200`, retry |
| Browser shows a CORS error | `CLIENT_URL` does not exactly match the page origin | Update the Render env var and redeploy |
| Browser blocks the API request despite CORS | Vercel CSP `connect-src` does not allow the API host | Update `client/vercel.json`, redeploy the client |
| `503` from health | MongoDB is unreachable | Check Atlas network access and `MONGO_URI` |
| Login succeeds but data is missing | Wrong database in `MONGO_URI` | Include the database name in the connection string |
