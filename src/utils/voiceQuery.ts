const VOICE_COMMAND_PREFIXES = [
  /^please\s+/i,
  /^can you\s+/i,
  /^could you\s+/i,
  /^search educational videos\s+(?:about|on|for)\s+/i,
  /^find educational videos\s+(?:about|on|for)\s+/i,
  /^find beginner tutorials\s+(?:for|on|about)\s+/i,
  /^find tutorials\s+(?:for|on|about)\s+/i,
  /^find videos\s+(?:about|on|for)\s+/i,
  /^show me lectures\s+(?:on|about|for)\s+/i,
  /^show lectures\s+(?:on|about|for)\s+/i,
  /^show me videos\s+(?:about|on|for)\s+/i,
  /^watch videos\s+(?:about|on|for)\s+/i,
  /^i want to learn\s+/i,
  /^want to learn\s+/i,
  /^find research papers\s+(?:about|on|for)\s+/i,
  /^find papers\s+(?:about|on|for)\s+/i,
  /^show me studies\s+(?:about|on|for)\s+/i,
  /^show studies\s+(?:about|on|for)\s+/i,
  /^show me papers\s+(?:about|on|for)\s+/i,
  /^search for research\s+(?:about|on)\s+/i,
  /^research papers\s+(?:about|on|for)\s+/i,
  /^find information about\s+/i,
  /^search for\s+/i,
  /^tell me about\s+/i,
  /^learn about\s+/i,
  /^research\s+/i,
  /^explain\s+/i,
  /^explore\s+/i,
  /^what is\s+/i,
  /^what are\s+/i,
  /^who is\s+/i,
  /^who are\s+/i,
];

/**
 * Extracts a clean topic query from natural voice dictation phrases
 * (e.g. "Explain quantum computing." -> "quantum computing") while leaving
 * standard keyword queries intact.
 */
export function extractVoiceSearchTopic(rawInput: string): string {
  let cleaned = rawInput.trim().replace(/\s+/g, ' ');
  if (!cleaned) return '';

  // Strip trailing sentence punctuation often appended by voice dictation tools
  cleaned = cleaned.replace(/[.?!]+$/g, '').trim();

  let changed = true;
  while (changed && cleaned.length > 0) {
    changed = false;
    for (const prefix of VOICE_COMMAND_PREFIXES) {
      const next = cleaned.replace(prefix, '').trim();
      if (next !== cleaned && next.length > 0) {
        cleaned = next;
        changed = true;
      }
    }
  }

  return cleaned.replace(/^(?:a|an|the)\s+/i, (match) =>
    cleaned.split(/\s+/).length > 2 ? '' : match
  ).trim();
}
