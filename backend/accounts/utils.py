def normalize_phone(phone: str) -> str:
    p = (phone or '').strip().replace(' ', '').replace('-', '').replace('.', '')
    if not p:
        return ''
    if p.startswith('00'):
        p = '+' + p[2:]
    if p.startswith('221') and len(p) == 12:
        p = '+' + p
    # Senegal local mobile numbers (9 digits starting with 7)
    if p.startswith('7') and len(p) == 9:
        p = '+221' + p
    return p
