-- Guess Who 2026: initial accounts and questions with fictional test answers.
-- Run after creating the gw2026_* tables in the selected database.
-- Existing questions, accounts and submitted answers are left unchanged.

SET NAMES utf8mb4;

START TRANSACTION;

-- BEGIN Guess Who 2026 account seed

INSERT INTO `gw2026_teams` (`team_name`, `team_code`, `is_admin`)
VALUES
  ('admin', 'admin1!', 1),
  ('investigator_1', 'password1!', 0),
  ('investigator_2', 'password2!', 0),
  ('investigator_3', 'password3!', 0),
  ('investigator_4', 'password4!', 0),
  ('investigator_5', 'password5!', 0),
  ('investigator_6', 'password6!', 0),
  ('investigator_7', 'password7!', 0),
  ('investigator_8', 'password8!', 0)
ON DUPLICATE KEY UPDATE `team_name` = `team_name`;

-- END Guess Who 2026 account seed

-- BEGIN Guess Who 2026 question seed

INSERT INTO `gw2026_questions`
  (`question_key`, `question_text`, `correct_answer`, `sort_order`)
VALUES
  ('door', 'Adgangsord', 'Open', 0),
  ('perpetrator', 'Gerningsperson', 'Alex Eksempel', 1),
  ('object', 'Genstand', 'Lysestage', 2),
  ('location', 'Gerningssted', 'Aarhus', 3)
ON DUPLICATE KEY UPDATE `question_key` = `question_key`;

-- END Guess Who 2026 question seed

COMMIT;
