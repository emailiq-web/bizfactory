-- Dédoublonnage des imports manuels de relevés, par propriétaire.
ALTER TABLE public.ressel_bank_transactions
  ADD COLUMN IF NOT EXISTS import_fingerprint text;

CREATE UNIQUE INDEX IF NOT EXISTS ressel_bank_transactions_user_fingerprint_uidx
  ON public.ressel_bank_transactions (user_id, import_fingerprint)
  WHERE import_fingerprint IS NOT NULL;
