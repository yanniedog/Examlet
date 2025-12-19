-- Users
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  display_name TEXT NOT NULL,
  karma INTEGER DEFAULT 20,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Institutions
CREATE TABLE IF NOT EXISTS institutions (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  country TEXT DEFAULT 'AU',
  created_by TEXT REFERENCES users(id)
);

-- Subjects
CREATE TABLE IF NOT EXISTS subjects (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  institution_id TEXT REFERENCES institutions(id),
  created_by TEXT REFERENCES users(id)
);

-- Questions
CREATE TABLE IF NOT EXISTS questions (
  id TEXT PRIMARY KEY,
  subject_id TEXT REFERENCES subjects(id),
  author_id TEXT REFERENCES users(id),
  question_title TEXT NOT NULL,
  question_text TEXT NOT NULL,
  question_type TEXT DEFAULT 'mcq', -- mcq, short_answer, essay
  options JSON, -- for MCQ: [{"text": "...", "explanation": "...", "is_correct": true}, ...]
  assessment_date DATE,
  explanation TEXT, -- generic explanation if still used
  upvotes INTEGER DEFAULT 0,
  downvotes INTEGER DEFAULT 0,
  flagged BOOLEAN DEFAULT FALSE,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Votes
CREATE TABLE IF NOT EXISTS votes (
  user_id TEXT REFERENCES users(id),
  question_id TEXT REFERENCES questions(id),
  vote INTEGER, -- 1 or -1
  PRIMARY KEY (user_id, question_id)
);

-- Reveals (unlocked explanations)
CREATE TABLE IF NOT EXISTS reveals (
  user_id TEXT REFERENCES users(id),
  question_id TEXT REFERENCES questions(id),
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id, question_id)
);

-- Comments
CREATE TABLE IF NOT EXISTS comments (
  id TEXT PRIMARY KEY,
  question_id TEXT REFERENCES questions(id),
  user_id TEXT REFERENCES users(id),
  comment_text TEXT NOT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

