# SplitEasy Postman checks — Week 3/4

Import `SplitEasy-Week3-4.postman_collection.json` into Postman, or run it with Newman.

The collection covers:

- registration and login for two separate users
- group creation, validation and per-owner listing
- group-scoped expense create, list, update and delete
- cross-user 404 checks for groups and expenses
- 401 checks for missing and invalid tokens
- malformed MongoDB id handling
- cascading deletion of a group's expenses

## Run locally

1. Start the API from `server/`:

   ```bash
   npm run dev
   ```

2. Import the collection into Postman.

3. Confirm the `baseUrl` collection variable is `http://localhost:5000/api`.
   Change it if your server uses another port.

4. Open the Collection Runner and run all folders in order.

Or use Newman:

```bash
npx newman run server/postman/SplitEasy-Week3-4.postman_collection.json \
  --env-var baseUrl=http://localhost:5000/api
```

On macOS, if AirPlay is using port 5000, start the API with `PORT=5001 npm run dev` and set `baseUrl` to `http://localhost:5001/api`.

## What happens to test data

Each run registers fresh User A and User B accounts with timestamped emails. The final requests delete both groups, which also cascades their expenses. There is no delete-user endpoint, so the two test accounts remain in MongoDB. Delete them manually if you do not want test accounts in your database.

The collection stores tokens and ids in collection variables, so a later request never needs a copied id. The `owner` field is deliberately sent as a fake id when User A creates Goa Trip; the assertion proves the API ignored it and used the JWT identity.
