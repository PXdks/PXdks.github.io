-- 博客评论与浏览量云数据库表结构（WorkBuddy 云服务 PostgreSQL）
-- 通过云服务数据库管理工具按单条语句执行（migrate 模式）。

-- 评论：公开读取、匿名可写（仅插入），不允许客户端改写或删除
CREATE TABLE community_comments (
  id          TEXT PRIMARY KEY,
  path        TEXT NOT NULL,
  nick        TEXT NOT NULL,
  content     TEXT NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  location    TEXT,
  device      TEXT,
  parent_id   TEXT
);

-- 页面浏览量
CREATE TABLE community_views (
  path   TEXT PRIMARY KEY,
  views  BIGINT NOT NULL DEFAULT 0
);

-- 「页面 + 访客 + 自然日」去重记录
CREATE TABLE community_view_seen (
  visitor_key TEXT PRIMARY KEY,
  day         BIGINT NOT NULL
);

-- 权限与行级安全
ALTER TABLE community_comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE community_views ENABLE ROW LEVEL SECURITY;
ALTER TABLE community_view_seen ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT ON TABLE community_comments TO authenticated, anon;
GRANT SELECT, INSERT, UPDATE ON TABLE community_views TO authenticated, anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE community_view_seen TO authenticated, anon;

CREATE POLICY community_comments_read ON community_comments FOR SELECT TO authenticated, anon USING (true);
CREATE POLICY community_comments_insert ON community_comments FOR INSERT TO authenticated, anon WITH CHECK (true);

CREATE POLICY community_views_read ON community_views FOR SELECT TO authenticated, anon USING (true);
CREATE POLICY community_views_insert ON community_views FOR INSERT TO authenticated, anon WITH CHECK (true);
CREATE POLICY community_views_update ON community_views FOR UPDATE TO authenticated, anon USING (true) WITH CHECK (true);

CREATE POLICY community_view_seen_read ON community_view_seen FOR SELECT TO authenticated, anon USING (true);
CREATE POLICY community_view_seen_insert ON community_view_seen FOR INSERT TO authenticated, anon WITH CHECK (true);
CREATE POLICY community_view_seen_update ON community_view_seen FOR UPDATE TO authenticated, anon USING (true) WITH CHECK (true);
CREATE POLICY community_view_seen_delete ON community_view_seen FOR DELETE TO authenticated, anon USING (true);
