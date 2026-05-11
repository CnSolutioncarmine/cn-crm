
-- Table for individual technician ratings on KB articles
CREATE TABLE public.kb_article_ratings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  article_id UUID NOT NULL REFERENCES public.knowledge_base_articles(id) ON DELETE CASCADE,
  user_id UUID NOT NULL,
  is_helpful BOOLEAN NOT NULL,
  ticket_id UUID REFERENCES public.tickets(id) ON DELETE SET NULL,
  comment TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(article_id, user_id, ticket_id)
);

ALTER TABLE public.kb_article_ratings ENABLE ROW LEVEL SECURITY;

-- Tecnici can see all ratings for their company's articles
CREATE POLICY "Authenticated users can view ratings"
  ON public.kb_article_ratings FOR SELECT TO authenticated
  USING (true);

-- Users can insert their own ratings
CREATE POLICY "Users can insert own ratings"
  ON public.kb_article_ratings FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);

-- Users can update their own ratings
CREATE POLICY "Users can update own ratings"
  ON public.kb_article_ratings FOR UPDATE TO authenticated
  USING (auth.uid() = user_id);

-- Users can delete their own ratings
CREATE POLICY "Users can delete own ratings"
  ON public.kb_article_ratings FOR DELETE TO authenticated
  USING (auth.uid() = user_id);

-- Trigger to update helpful/not_helpful counts on the article
CREATE OR REPLACE FUNCTION public.update_kb_article_rating_counts()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE knowledge_base_articles SET
    helpful_count = (SELECT COUNT(*) FROM kb_article_ratings WHERE article_id = COALESCE(NEW.article_id, OLD.article_id) AND is_helpful = true),
    not_helpful_count = (SELECT COUNT(*) FROM kb_article_ratings WHERE article_id = COALESCE(NEW.article_id, OLD.article_id) AND is_helpful = false),
    updated_at = now()
  WHERE id = COALESCE(NEW.article_id, OLD.article_id);
  RETURN COALESCE(NEW, OLD);
END;
$$;

CREATE TRIGGER trg_kb_article_rating_counts
  AFTER INSERT OR UPDATE OR DELETE ON public.kb_article_ratings
  FOR EACH ROW EXECUTE FUNCTION public.update_kb_article_rating_counts();
