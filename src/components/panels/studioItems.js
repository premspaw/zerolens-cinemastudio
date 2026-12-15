export const studioItems = [
    { id: 'edits', label: 'AI Reel Editor', shortLabel: 'Edits' },
    { id: 'ai', label: 'AI', shortLabel: 'AI' },
    { id: 'image', label: 'Image', shortLabel: 'Image' },
    { id: 'ugc', label: 'UGC Engine', shortLabel: 'UGC' },
    { id: 'avatar', label: 'Avatar Character', shortLabel: 'Character' },
    { id: 'living-avatar', label: 'Living Avatar', shortLabel: 'Avatar' },
    { id: 'studio', label: 'Cinema Studio', shortLabel: 'Cinema' },
    { id: 'real-estate-studio', label: 'Real Estate Studio', shortLabel: 'Estate' },
    { id: 'marketing', label: 'Marketing', shortLabel: 'Market' },
    { id: 'templates', label: '9:16 Templates', shortLabel: 'Templates' },
    { id: 'remix', label: 'Remix', shortLabel: 'Remix' },
    { id: 'brand-voice', label: 'Brand Voice', shortLabel: 'Brand' },
    { id: 'yourvoice', label: 'Your Voice', shortLabel: 'Voice' },
    { id: 'assets', label: 'Assets Library', shortLabel: 'Assets' },
    { id: 'learn', label: 'Learn', shortLabel: 'Learn' },
    { id: 'mcp-connection', label: 'MCP Connection', shortLabel: 'MCP' },
    { id: 'admin', label: 'Admin', shortLabel: 'Admin' },
]

export const visibleStudioItems = admin => studioItems.filter(({ id }) => admin || !['admin', 'living-avatar'].includes(id))
