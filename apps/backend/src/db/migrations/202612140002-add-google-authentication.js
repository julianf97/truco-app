import { DataTypes } from 'sequelize';
import { getSelectedSchema } from '../config.js';

const schema = getSelectedSchema();
const usersTable = { tableName: 'users', schema };
const googleSubjectConstraint = 'users_google_subject_unique';

export async function up({ context: queryInterface }) {
  await queryInterface.changeColumn(usersTable, 'password_hash', {
    type: DataTypes.STRING(255),
    allowNull: true,
  });

  await queryInterface.addColumn(usersTable, 'google_subject', {
    type: DataTypes.STRING(255),
    allowNull: true,
  });

  await queryInterface.addConstraint(usersTable, {
    fields: ['google_subject'],
    type: 'unique',
    name: googleSubjectConstraint,
  });
}

export async function down({ context: queryInterface }) {
  await queryInterface.removeConstraint(usersTable, googleSubjectConstraint);
  await queryInterface.removeColumn(usersTable, 'google_subject');
  await queryInterface.changeColumn(usersTable, 'password_hash', {
    type: DataTypes.STRING(255),
    allowNull: false,
  });
}
