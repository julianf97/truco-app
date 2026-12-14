import { DataTypes } from 'sequelize';
import {
  MATCH_ACTION_TYPES,
  MATCH_STATUSES,
  PLAYER_COUNTS,
  ROOM_STATUSES,
  ROOM_VISIBILITIES,
  ROUND_MODES,
  ROUND_STATUSES,
  TARGET_SCORES,
  USER_ROLES,
} from '../../constants/constants.js';
import { getSelectedSchema, quoteIdentifier } from '../config.js';

const schema = getSelectedSchema();
const table = (name) => `${quoteIdentifier(schema)}.${quoteIdentifier(name)}`;

export async function up({ context: queryInterface }) {
  await queryInterface.createTable(
    'users',
    {
      id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      username: { type: DataTypes.STRING(255), allowNull: false, unique: true },
      email: { type: DataTypes.STRING(255), allowNull: false, unique: true },
      password_hash: { type: DataTypes.STRING(255), allowNull: false },
      role: {
        type: DataTypes.ENUM(...Object.values(USER_ROLES)),
        allowNull: false,
        defaultValue: USER_ROLES.REGULAR,
      },
      enabled: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: true,
      },
      last_login_at: { type: DataTypes.DATE, allowNull: true },
      created_at: {
        type: DataTypes.DATE,
        allowNull: false,
        defaultValue: DataTypes.NOW,
      },
      updated_at: {
        type: DataTypes.DATE,
        allowNull: false,
        defaultValue: DataTypes.NOW,
      },
    },
    { schema },
  );

  await queryInterface.createTable(
    'rooms',
    {
      id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      name: { type: DataTypes.STRING(100), allowNull: false },
      code: { type: DataTypes.STRING(32), allowNull: false, unique: true },
      owner_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
        references: { model: { tableName: 'users', schema }, key: 'id' },
        onDelete: 'RESTRICT',
        onUpdate: 'CASCADE',
      },
      visibility: {
        type: DataTypes.ENUM(...Object.values(ROOM_VISIBILITIES)),
        allowNull: false,
        defaultValue: ROOM_VISIBILITIES.PUBLIC,
      },
      status: {
        type: DataTypes.ENUM(...Object.values(ROOM_STATUSES)),
        allowNull: false,
        defaultValue: ROOM_STATUSES.WAITING,
      },
      max_players: { type: DataTypes.INTEGER, allowNull: false },
      target_score: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: TARGET_SCORES.THIRTY,
      },
      flor_enabled: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: false,
      },
      punta_y_hacha_enabled: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: false,
      },
      password_hash: { type: DataTypes.STRING(255), allowNull: true },
      created_at: {
        type: DataTypes.DATE,
        allowNull: false,
        defaultValue: DataTypes.NOW,
      },
      updated_at: {
        type: DataTypes.DATE,
        allowNull: false,
        defaultValue: DataTypes.NOW,
      },
    },
    { schema },
  );

  await queryInterface.createTable(
    'room_players',
    {
      id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      room_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
        references: { model: { tableName: 'rooms', schema }, key: 'id' },
        onDelete: 'CASCADE',
        onUpdate: 'CASCADE',
      },
      user_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
        references: { model: { tableName: 'users', schema }, key: 'id' },
        onDelete: 'RESTRICT',
        onUpdate: 'CASCADE',
      },
      team_number: { type: DataTypes.SMALLINT, allowNull: false },
      seat_position: { type: DataTypes.SMALLINT, allowNull: false },
      is_ready: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: false,
      },
      joined_at: {
        type: DataTypes.DATE,
        allowNull: false,
        defaultValue: DataTypes.NOW,
      },
      created_at: {
        type: DataTypes.DATE,
        allowNull: false,
        defaultValue: DataTypes.NOW,
      },
      updated_at: {
        type: DataTypes.DATE,
        allowNull: false,
        defaultValue: DataTypes.NOW,
      },
    },
    { schema },
  );

  await queryInterface.createTable(
    'matches',
    {
      id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      engine_match_id: {
        type: DataTypes.STRING(255),
        allowNull: false,
        unique: true,
      },
      room_id: {
        type: DataTypes.INTEGER,
        allowNull: true,
        references: { model: { tableName: 'rooms', schema }, key: 'id' },
        onDelete: 'SET NULL',
        onUpdate: 'CASCADE',
      },
      status: {
        type: DataTypes.ENUM(...Object.values(MATCH_STATUSES)),
        allowNull: false,
        defaultValue: MATCH_STATUSES.PENDING,
      },
      player_count: { type: DataTypes.SMALLINT, allowNull: false },
      target_score: { type: DataTypes.INTEGER, allowNull: false },
      flor_enabled: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: false,
      },
      punta_y_hacha_enabled: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: false,
      },
      winning_team_id: { type: DataTypes.INTEGER, allowNull: true },
      started_at: { type: DataTypes.DATE, allowNull: true },
      finished_at: { type: DataTypes.DATE, allowNull: true },
      created_at: {
        type: DataTypes.DATE,
        allowNull: false,
        defaultValue: DataTypes.NOW,
      },
      updated_at: {
        type: DataTypes.DATE,
        allowNull: false,
        defaultValue: DataTypes.NOW,
      },
    },
    { schema },
  );

  await queryInterface.createTable(
    'match_teams',
    {
      id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      match_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
        references: { model: { tableName: 'matches', schema }, key: 'id' },
        onDelete: 'RESTRICT',
        onUpdate: 'CASCADE',
      },
      engine_team_id: { type: DataTypes.STRING(255), allowNull: false },
      team_number: { type: DataTypes.SMALLINT, allowNull: false },
      score: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
      created_at: {
        type: DataTypes.DATE,
        allowNull: false,
        defaultValue: DataTypes.NOW,
      },
      updated_at: {
        type: DataTypes.DATE,
        allowNull: false,
        defaultValue: DataTypes.NOW,
      },
    },
    { schema },
  );

  await queryInterface.createTable(
    'match_players',
    {
      id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      match_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
        references: { model: { tableName: 'matches', schema }, key: 'id' },
        onDelete: 'RESTRICT',
        onUpdate: 'CASCADE',
      },
      match_team_id: { type: DataTypes.INTEGER, allowNull: false },
      user_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
        references: { model: { tableName: 'users', schema }, key: 'id' },
        onDelete: 'RESTRICT',
        onUpdate: 'CASCADE',
      },
      engine_player_id: { type: DataTypes.STRING(255), allowNull: false },
      seat_position: { type: DataTypes.SMALLINT, allowNull: false },
      created_at: {
        type: DataTypes.DATE,
        allowNull: false,
        defaultValue: DataTypes.NOW,
      },
      updated_at: {
        type: DataTypes.DATE,
        allowNull: false,
        defaultValue: DataTypes.NOW,
      },
    },
    { schema },
  );

  await queryInterface.createTable(
    'match_rounds',
    {
      id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      match_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
        references: { model: { tableName: 'matches', schema }, key: 'id' },
        onDelete: 'RESTRICT',
        onUpdate: 'CASCADE',
      },
      round_number: { type: DataTypes.INTEGER, allowNull: false },
      mode: {
        type: DataTypes.ENUM(...Object.values(ROUND_MODES)),
        allowNull: false,
      },
      status: {
        type: DataTypes.ENUM(...Object.values(ROUND_STATUSES)),
        allowNull: false,
        defaultValue: ROUND_STATUSES.WAITING,
      },
      mano_player_id: { type: DataTypes.INTEGER, allowNull: false },
      dealer_player_id: { type: DataTypes.INTEGER, allowNull: false },
      winning_team_id: { type: DataTypes.INTEGER, allowNull: true },
      started_at: { type: DataTypes.DATE, allowNull: true },
      finished_at: { type: DataTypes.DATE, allowNull: true },
      created_at: {
        type: DataTypes.DATE,
        allowNull: false,
        defaultValue: DataTypes.NOW,
      },
      updated_at: {
        type: DataTypes.DATE,
        allowNull: false,
        defaultValue: DataTypes.NOW,
      },
    },
    { schema },
  );

  await queryInterface.createTable(
    'match_actions',
    {
      id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      match_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
        references: { model: { tableName: 'matches', schema }, key: 'id' },
        onDelete: 'RESTRICT',
        onUpdate: 'CASCADE',
      },
      match_round_id: { type: DataTypes.INTEGER, allowNull: false },
      match_player_id: { type: DataTypes.INTEGER, allowNull: false },
      action_type: {
        type: DataTypes.ENUM(...Object.values(MATCH_ACTION_TYPES)),
        allowNull: false,
      },
      payload: { type: DataTypes.JSONB, allowNull: false, defaultValue: {} },
      sequence_number: { type: DataTypes.INTEGER, allowNull: false },
      client_action_id: { type: DataTypes.UUID, allowNull: false },
      created_at: {
        type: DataTypes.DATE,
        allowNull: false,
        defaultValue: DataTypes.NOW,
      },
      updated_at: {
        type: DataTypes.DATE,
        allowNull: false,
        defaultValue: DataTypes.NOW,
      },
    },
    { schema },
  );

  await queryInterface.createTable(
    'match_snapshots',
    {
      id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      match_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
        references: { model: { tableName: 'matches', schema }, key: 'id' },
        onDelete: 'RESTRICT',
        onUpdate: 'CASCADE',
      },
      version: { type: DataTypes.INTEGER, allowNull: false },
      engine_version: { type: DataTypes.STRING(100), allowNull: false },
      sequence_number: { type: DataTypes.INTEGER, allowNull: false },
      state: { type: DataTypes.JSONB, allowNull: false },
      created_at: {
        type: DataTypes.DATE,
        allowNull: false,
        defaultValue: DataTypes.NOW,
      },
      updated_at: {
        type: DataTypes.DATE,
        allowNull: false,
        defaultValue: DataTypes.NOW,
      },
    },
    { schema },
  );

  await queryInterface.createTable(
    'refresh_tokens',
    {
      id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      user_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
        references: { model: { tableName: 'users', schema }, key: 'id' },
        onDelete: 'CASCADE',
        onUpdate: 'CASCADE',
      },
      token_hash: {
        type: DataTypes.STRING(255),
        allowNull: false,
        unique: true,
      },
      expires_at: { type: DataTypes.DATE, allowNull: false },
      revoked_at: { type: DataTypes.DATE, allowNull: true },
      created_at: {
        type: DataTypes.DATE,
        allowNull: false,
        defaultValue: DataTypes.NOW,
      },
      updated_at: {
        type: DataTypes.DATE,
        allowNull: false,
        defaultValue: DataTypes.NOW,
      },
    },
    { schema },
  );

  await queryInterface.addConstraint(
    { tableName: 'room_players', schema },
    {
      fields: ['room_id', 'user_id'],
      type: 'unique',
      name: 'room_players_room_user_unique',
    },
  );
  await queryInterface.addConstraint(
    { tableName: 'room_players', schema },
    {
      fields: ['room_id', 'seat_position'],
      type: 'unique',
      name: 'room_players_room_seat_unique',
    },
  );
  await queryInterface.addConstraint(
    { tableName: 'match_teams', schema },
    {
      fields: ['match_id', 'team_number'],
      type: 'unique',
      name: 'match_teams_match_team_number_unique',
    },
  );
  await queryInterface.addConstraint(
    { tableName: 'match_teams', schema },
    {
      fields: ['match_id', 'engine_team_id'],
      type: 'unique',
      name: 'match_teams_match_engine_team_unique',
    },
  );
  await queryInterface.addConstraint(
    { tableName: 'match_teams', schema },
    {
      fields: ['match_id', 'id'],
      type: 'unique',
      name: 'match_teams_match_id_id_unique',
    },
  );
  await queryInterface.addConstraint(
    { tableName: 'match_players', schema },
    {
      fields: ['match_id', 'user_id'],
      type: 'unique',
      name: 'match_players_match_user_unique',
    },
  );
  await queryInterface.addConstraint(
    { tableName: 'match_players', schema },
    {
      fields: ['match_id', 'seat_position'],
      type: 'unique',
      name: 'match_players_match_seat_unique',
    },
  );
  await queryInterface.addConstraint(
    { tableName: 'match_players', schema },
    {
      fields: ['match_id', 'engine_player_id'],
      type: 'unique',
      name: 'match_players_match_engine_player_unique',
    },
  );
  await queryInterface.addConstraint(
    { tableName: 'match_players', schema },
    {
      fields: ['match_id', 'id'],
      type: 'unique',
      name: 'match_players_match_id_id_unique',
    },
  );
  await queryInterface.addConstraint(
    { tableName: 'match_rounds', schema },
    {
      fields: ['match_id', 'round_number'],
      type: 'unique',
      name: 'match_rounds_match_round_number_unique',
    },
  );
  await queryInterface.addConstraint(
    { tableName: 'match_rounds', schema },
    {
      fields: ['match_id', 'id'],
      type: 'unique',
      name: 'match_rounds_match_id_id_unique',
    },
  );
  await queryInterface.addConstraint(
    { tableName: 'match_actions', schema },
    {
      fields: ['match_id', 'sequence_number'],
      type: 'unique',
      name: 'match_actions_match_sequence_unique',
    },
  );
  await queryInterface.addConstraint(
    { tableName: 'match_actions', schema },
    {
      fields: ['match_id', 'client_action_id'],
      type: 'unique',
      name: 'match_actions_match_client_action_unique',
    },
  );
  await queryInterface.addConstraint(
    { tableName: 'match_snapshots', schema },
    {
      fields: ['match_id', 'version'],
      type: 'unique',
      name: 'match_snapshots_match_version_unique',
    },
  );

  await queryInterface.addConstraint(
    { tableName: 'match_players', schema },
    {
      fields: ['match_id', 'match_team_id'],
      type: 'foreign key',
      name: 'match_players_team_same_match_fk',
      references: {
        table: { tableName: 'match_teams', schema },
        fields: ['match_id', 'id'],
      },
      onDelete: 'RESTRICT',
      onUpdate: 'CASCADE',
    },
  );
  await queryInterface.addConstraint(
    { tableName: 'matches', schema },
    {
      fields: ['id', 'winning_team_id'],
      type: 'foreign key',
      name: 'matches_winner_same_match_fk',
      references: {
        table: { tableName: 'match_teams', schema },
        fields: ['match_id', 'id'],
      },
      onDelete: 'RESTRICT',
      onUpdate: 'CASCADE',
    },
  );
  await queryInterface.addConstraint(
    { tableName: 'match_rounds', schema },
    {
      fields: ['match_id', 'mano_player_id'],
      type: 'foreign key',
      name: 'match_rounds_mano_same_match_fk',
      references: {
        table: { tableName: 'match_players', schema },
        fields: ['match_id', 'id'],
      },
      onDelete: 'RESTRICT',
      onUpdate: 'CASCADE',
    },
  );
  await queryInterface.addConstraint(
    { tableName: 'match_rounds', schema },
    {
      fields: ['match_id', 'dealer_player_id'],
      type: 'foreign key',
      name: 'match_rounds_dealer_same_match_fk',
      references: {
        table: { tableName: 'match_players', schema },
        fields: ['match_id', 'id'],
      },
      onDelete: 'RESTRICT',
      onUpdate: 'CASCADE',
    },
  );
  await queryInterface.addConstraint(
    { tableName: 'match_rounds', schema },
    {
      fields: ['match_id', 'winning_team_id'],
      type: 'foreign key',
      name: 'match_rounds_winner_same_match_fk',
      references: {
        table: { tableName: 'match_teams', schema },
        fields: ['match_id', 'id'],
      },
      onDelete: 'RESTRICT',
      onUpdate: 'CASCADE',
    },
  );
  await queryInterface.addConstraint(
    { tableName: 'match_actions', schema },
    {
      fields: ['match_id', 'match_round_id'],
      type: 'foreign key',
      name: 'match_actions_round_same_match_fk',
      references: {
        table: { tableName: 'match_rounds', schema },
        fields: ['match_id', 'id'],
      },
      onDelete: 'RESTRICT',
      onUpdate: 'CASCADE',
    },
  );
  await queryInterface.addConstraint(
    { tableName: 'match_actions', schema },
    {
      fields: ['match_id', 'match_player_id'],
      type: 'foreign key',
      name: 'match_actions_player_same_match_fk',
      references: {
        table: { tableName: 'match_players', schema },
        fields: ['match_id', 'id'],
      },
      onDelete: 'RESTRICT',
      onUpdate: 'CASCADE',
    },
  );

  await queryInterface.sequelize.query(
    `ALTER TABLE ${table('rooms')} ADD CONSTRAINT rooms_max_players_check CHECK (max_players IN (${Object.values(PLAYER_COUNTS).join(', ')}))`,
  );
  await queryInterface.sequelize.query(
    `ALTER TABLE ${table('rooms')} ADD CONSTRAINT rooms_target_score_check CHECK (target_score IN (${Object.values(TARGET_SCORES).join(', ')}))`,
  );
  await queryInterface.sequelize.query(
    `ALTER TABLE ${table('rooms')} ADD CONSTRAINT rooms_punta_y_hacha_check CHECK (NOT punta_y_hacha_enabled OR max_players = ${PLAYER_COUNTS.SIX})`,
  );
  await queryInterface.sequelize.query(
    `ALTER TABLE ${table('rooms')} ADD CONSTRAINT rooms_private_password_check CHECK ((visibility = 'private' AND password_hash IS NOT NULL) OR (visibility = 'public' AND password_hash IS NULL))`,
  );
  await queryInterface.sequelize.query(
    `ALTER TABLE ${table('room_players')} ADD CONSTRAINT room_players_team_number_check CHECK (team_number IN (1, 2))`,
  );
  await queryInterface.sequelize.query(
    `ALTER TABLE ${table('room_players')} ADD CONSTRAINT room_players_seat_position_check CHECK (seat_position BETWEEN 1 AND 6)`,
  );
  await queryInterface.sequelize.query(
    `ALTER TABLE ${table('matches')} ADD CONSTRAINT matches_player_count_check CHECK (player_count IN (${Object.values(PLAYER_COUNTS).join(', ')}))`,
  );
  await queryInterface.sequelize.query(
    `ALTER TABLE ${table('matches')} ADD CONSTRAINT matches_target_score_check CHECK (target_score IN (${Object.values(TARGET_SCORES).join(', ')}))`,
  );
  await queryInterface.sequelize.query(
    `ALTER TABLE ${table('matches')} ADD CONSTRAINT matches_punta_y_hacha_check CHECK (NOT punta_y_hacha_enabled OR player_count = ${PLAYER_COUNTS.SIX})`,
  );
  await queryInterface.sequelize.query(
    `ALTER TABLE ${table('match_teams')} ADD CONSTRAINT match_teams_number_check CHECK (team_number IN (1, 2))`,
  );
  await queryInterface.sequelize.query(
    `ALTER TABLE ${table('match_teams')} ADD CONSTRAINT match_teams_score_check CHECK (score >= 0)`,
  );
  await queryInterface.sequelize.query(
    `ALTER TABLE ${table('match_players')} ADD CONSTRAINT match_players_seat_position_check CHECK (seat_position BETWEEN 1 AND 6)`,
  );
  await queryInterface.sequelize.query(
    `ALTER TABLE ${table('match_rounds')} ADD CONSTRAINT match_rounds_round_number_check CHECK (round_number > 0)`,
  );
  await queryInterface.sequelize.query(
    `ALTER TABLE ${table('match_actions')} ADD CONSTRAINT match_actions_sequence_number_check CHECK (sequence_number > 0)`,
  );
  await queryInterface.sequelize.query(
    `ALTER TABLE ${table('match_snapshots')} ADD CONSTRAINT match_snapshots_version_check CHECK (version > 0)`,
  );
  await queryInterface.sequelize.query(
    `ALTER TABLE ${table('match_snapshots')} ADD CONSTRAINT match_snapshots_sequence_number_check CHECK (sequence_number >= 0)`,
  );

  await queryInterface.addIndex(
    { tableName: 'rooms', schema },
    ['status', 'visibility'],
    { name: 'rooms_status_visibility_index' },
  );
  await queryInterface.addIndex({ tableName: 'matches', schema }, ['status'], {
    name: 'matches_status_index',
  });
  await queryInterface.addIndex(
    { tableName: 'matches', schema },
    ['finished_at'],
    { name: 'matches_finished_at_index' },
  );
  await queryInterface.addIndex(
    { tableName: 'match_players', schema },
    ['user_id'],
    { name: 'match_players_user_id_index' },
  );
  await queryInterface.addIndex(
    { tableName: 'match_snapshots', schema },
    ['match_id', 'sequence_number'],
    { name: 'match_snapshots_latest_index' },
  );
  await queryInterface.addIndex(
    { tableName: 'refresh_tokens', schema },
    ['user_id', 'expires_at'],
    { name: 'refresh_tokens_user_expiration_index' },
  );
}

export async function down({ context: queryInterface }) {
  for (const name of [
    'refresh_tokens',
    'match_snapshots',
    'match_actions',
    'match_rounds',
    'match_players',
    'match_teams',
    'matches',
    'room_players',
    'rooms',
    'users',
  ]) {
    await queryInterface.dropTable({ tableName: name, schema });
  }

  for (const name of [
    'enum_match_actions_action_type',
    'enum_match_rounds_status',
    'enum_match_rounds_mode',
    'enum_matches_status',
    'enum_rooms_status',
    'enum_rooms_visibility',
    'enum_users_role',
  ]) {
    await queryInterface.sequelize.query('DROP TYPE IF EXISTS ' + table(name));
  }
}
