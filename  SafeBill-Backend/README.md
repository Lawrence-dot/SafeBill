# SafeBill

SafeBill is a .NET authentication API with separate API, application,
and infrastructure projects.

## Project layout

- `src/SafeBill.Api` - HTTP API, authentication endpoints, and configuration.
- `src/SafeBill.Application` - authentication DTOs and service interfaces.
- `src/SafeBill.Infrastructure` - Identity, email, JWT, refresh tokens, and persistence.
- `tests/SafeBill.UnitTests` - unit tests.
- `tests/SafeBill.IntegrationTests` - integration tests.

The EF Core migrations cover authentication and Identity data only. The new
baseline is intended for a fresh SafeBill database; existing databases require
a data-preserving migration plan before applying this migration history.

Build the solution with:

```sh
dotnet build SafeBill.slnx
```
