-- Foto da fachada da loja: obrigatória a partir de agora no cadastro (validada no DTO),
-- mas nullable no banco pra não quebrar lojas que já existiam antes dessa regra.
ALTER TABLE "stores" ADD COLUMN "facadePhotoUrl" TEXT;
