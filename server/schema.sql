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

-- 评论点赞明细：不开放直读直写，仅通过 SECURITY DEFINER RPC 访问，隐藏 liker_key
CREATE TABLE community_comment_likes (
  comment_id TEXT NOT NULL REFERENCES community_comments(id) ON DELETE CASCADE,
  liker_key  TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (comment_id, liker_key)
);
ALTER TABLE community_comment_likes ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE community_comment_likes FROM anon, authenticated;

CREATE OR REPLACE FUNCTION public.get_comment_likes(p_path text, p_liker_key text)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT jsonb_build_object(
    'counts', COALESCE((
      SELECT jsonb_object_agg(t.comment_id, t.cnt) FROM (
        SELECT l.comment_id, COUNT(*)::int AS cnt
        FROM community_comment_likes l
        JOIN community_comments c ON c.id = l.comment_id
        WHERE c.path = p_path
        GROUP BY l.comment_id
      ) t
    ), '{}'::jsonb),
    'liked', COALESCE((
      SELECT jsonb_agg(s.comment_id) FROM (
        SELECT l.comment_id
        FROM community_comment_likes l
        JOIN community_comments c ON c.id = l.comment_id
        WHERE c.path = p_path AND l.liker_key = p_liker_key
        GROUP BY l.comment_id
      ) s
    ), '[]'::jsonb)
  );
$$;

CREATE OR REPLACE FUNCTION public.toggle_comment_like(p_comment_id text, p_liker_key text)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_exists boolean;
  v_liked boolean;
  v_likes int;
BEGIN
  SELECT EXISTS(SELECT 1 FROM community_comments WHERE id = p_comment_id) INTO v_exists;
  IF NOT v_exists THEN
    RAISE EXCEPTION 'comment not found';
  END IF;
  DELETE FROM community_comment_likes WHERE comment_id = p_comment_id AND liker_key = p_liker_key;
  IF FOUND THEN
    v_liked := false;
  ELSE
    INSERT INTO community_comment_likes (comment_id, liker_key) VALUES (p_comment_id, p_liker_key)
    ON CONFLICT (comment_id, liker_key) DO NOTHING;
    v_liked := true;
  END IF;
  SELECT COUNT(*)::int INTO v_likes FROM community_comment_likes WHERE comment_id = p_comment_id;
  RETURN jsonb_build_object('likes', v_likes, 'liked', v_liked);
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_comment_likes(text, text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.toggle_comment_like(text, text) TO anon, authenticated;
