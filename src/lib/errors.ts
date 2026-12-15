// Traduz códigos de erro do banco para mensagens claras.
const MESSAGES: Record<string, string> = {
  slug_taken: 'Esse endereço de link já está em uso. Escolha outro.',
  slot_taken: 'Esse horário acabou de ser ocupado. Escolha outro.',
  appointments_no_overlap: 'Esse barbeiro já tem outro atendimento nesse horário.',
  slot_unavailable: 'Esse horário não está mais disponível. Escolha outro.',
  invalid_services: 'Escolha pelo menos um serviço válido.',
  invalid_barber: 'Escolha um barbeiro ativo.',
  invalid_name: 'Informe um nome com pelo menos 2 letras.',
  invalid_phone: 'Informe um WhatsApp válido com DDD.',
  too_many_bookings: 'Você já tem 3 horários marcados. Cancele um para marcar outro.',
  shop_not_found: 'Barbearia não encontrada.',
  forbidden: 'Você não tem permissão para isso.',
  not_authenticated: 'Sua sessão expirou. Entre novamente.',
  'Invalid login credentials': 'E-mail ou senha incorretos.',
  'Email not confirmed': 'Confirme seu e-mail pelo link que enviamos antes de entrar.',
  'User already registered': 'Já existe uma conta com esse e-mail. Faça login.',
}

export function errorMessage(err: unknown): string {
  const raw =
    typeof err === 'string' ? err : err && typeof err === 'object' && 'message' in err ? String((err as { message: unknown }).message) : ''
  for (const [code, msg] of Object.entries(MESSAGES)) if (raw.includes(code)) return msg
  if (raw.includes('23503')) return 'Não dá para apagar: já existem agendamentos ligados a esse item. Desative em vez de apagar.'
  if (raw.includes('violates check constraint')) return 'Algum campo está fora do formato permitido. Revise e tente de novo.'
  if (raw.toLowerCase().includes('fetch')) return 'Sem conexão. Verifique sua internet e tente de novo.'
  console.error(err)
  return 'Algo deu errado. Tente de novo em instantes.'
}
