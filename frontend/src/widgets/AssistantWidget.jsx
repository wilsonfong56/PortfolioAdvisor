import React from "react";
import { Sparkles, Trash2 } from "lucide-react";
import ChatPanel from "../chat/ChatPanel.jsx";
import { useChat } from "../chat/ChatContext.jsx";
import { IconButton, Widget } from "../components/ui/index.jsx";

export default function AssistantWidget({ editing, onHide }) {
    const { messages, clear } = useChat();
    const actions = messages.length > 0 && (
        <IconButton label="Clear conversation" onClick={clear}>
            <Trash2 size={13} />
        </IconButton>
    );
    return (
        <Widget title="Assistant" icon={Sparkles} editing={editing} onHide={onHide} actions={actions} padded={false}>
            <ChatPanel />
        </Widget>
    );
}
