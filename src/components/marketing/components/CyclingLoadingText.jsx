import React from 'react';
import { LOADING_MESSAGES_DEFAULT } from '../marketingConstants';

function CyclingLoadingText({ messages = LOADING_MESSAGES_DEFAULT }) {
    const [idx, setIdx] = React.useState(0);
    const [visible, setVisible] = React.useState(true);
    React.useEffect(() => {
        setIdx(0);
        const interval = setInterval(() => {
            setVisible(false);
            setTimeout(() => { setIdx(i => (i + 1) % messages.length); setVisible(true); }, 400);
        }, 3000);
        return () => clearInterval(interval);
    }, [messages]);
    return (
        <p style={{ transition: 'opacity 0.4s', opacity: visible ? 1 : 0 }}
            className="text-white/60 text-sm font-semibold tracking-wide text-center max-w-xs">
            {messages[idx]}
        </p>
    );
}

export { CyclingLoadingText };
export default CyclingLoadingText;
