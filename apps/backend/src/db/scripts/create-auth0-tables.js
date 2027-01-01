// Additive only: explicitly run after reviewing configuration and backing up the database.
import { sequelize } from '../index.js';
import Auth0Identity from '../../models/auth0-identity.js';
import Auth0Session from '../../models/auth0-session.js';

try {
  await sequelize.authenticate();
  await Auth0Identity.sync({ force: false, alter: false });
  await Auth0Session.sync({ force: false, alter: false });
  console.log(
    'Auth0 identity and session tables are ready. Existing tables were not modified.',
  );
} finally {
  await sequelize.close();
}
