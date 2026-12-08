# Balay MySQL Schema

The project uses MySQL 8, as selected by the user. `src/db/schema.sql` is a cleaned initial schema based on the supplied `boarding_house_db` dump. The listing module uses this database; the public welcome page still works independently. See `listings.md` for listing endpoints and setup.

## Requirements

Use MySQL **8.0.16 or newer**. MySQL 5.5/5.7 and MariaDB are not supported by this script. The schema uses enforced CHECK constraints, JSON columns, and the `utf8mb4_0900_ai_ci` collation.

## Apply in MySQL Workbench

1. Connect to the intended development MySQL server.
2. Open `src/db/schema.sql` using **File → Open SQL Script**.
3. Review the script, then execute it. It selects or creates `boarding_house_db`.
4. Refresh Schemas. Expect six tables and two views.

The script has been applied to the local development server, followed by the listing migrations. The initial script itself contains no sample accounts or listings. `npm run seed` separately adds 20 labeled fictional listings and links the existing demo landlord identity.

## Changes from the supplied dump

- Removed table drops, temporary placeholder views, table locks, and disabled foreign-key checks.
- Ordered tables by their foreign-key dependencies: `users`, `listings`, `inquiries`, `tenancies`, `rent_schedules`, `rent_payments`.
- Created `rent_schedule_balances` before its dependent `overdue_rent` view.
- Replaced hard-coded `root@localhost` definers with `SQL SECURITY INVOKER`.
- Preserved the supplied columns, relationships, indexes, rent checks, and date checks.
- Added a CHECK constraint limiting `listings.is_available` to `0` or `1` for newly created tables.
- Formatted the balance and overdue queries without changing their intended results. Overdue rows must have a past due date, positive balance, and active tenancy. Partially paid future bills are not overdue; a bill due today is not overdue yet.

## Existing databases

`CREATE TABLE IF NOT EXISTS` leaves existing tables and records in place. It does **not** upgrade their definitions or add missing constraints. This is an initial schema, not a migration system. Compare existing definitions before relying on the new availability constraint.

`CREATE OR REPLACE VIEW` updates the two existing view definitions. The applying account needs the relevant database/table creation and view privileges; accounts querying the views need access to the underlying tables. DDL is not an all-or-nothing transaction in MySQL: if an error occurs, earlier successful statements remain applied. Run `npm run migrate` after initial setup; it checks for existing listing columns and constraints before adding missing definitions. Do not rerun the raw numbered ALTER scripts manually on already migrated tables.

Landlord/student role enforcement, ownership authorization, password hashing, and image management must be handled by the corresponding application modules. The supplied schema does not enforce user roles through foreign keys, does not include listing images or coordinates, and does not cap overpayments. The balance view clamps the displayed outstanding balance to zero.

## Isolated schema verification

```powershell
node scripts/check-mysql-schema.js
```

The verifier uses the installed MySQL server binaries, starts a temporary server bound to loopback on a dynamically allocated port, and imports this schema there. It does not connect to the existing MySQL service. It checks reapplication, constraints, balances, and overdue results, then shuts down and removes its temporary data directory.

On Windows it defaults to `C:/Program Files/MySQL/MySQL Server 8.0/bin`. Set `MYSQL_BIN_DIR` to another MySQL binary directory if needed. Genuine results are recorded in `docs/mysql-schema-results.txt`.

References: [MySQL CHECK constraints](https://dev.mysql.com/doc/refman/8.0/en/create-table-check-constraints.html), [view creation and security](https://dev.mysql.com/doc/refman/8.0/en/create-view.html).
