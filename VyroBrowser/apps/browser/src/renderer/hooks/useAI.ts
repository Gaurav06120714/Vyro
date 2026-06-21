import { useEffect, useCallback } from 'react';
import { ipc, IPC } from '../lib/ipc';
import { useAIStore } from '../store/ai.store';
import { useUiStore } from '../store/ui.store';
import { useTabsStore } from '../store/tabs.store';
import { AIConversation, AIMessage, OllamaModel } from '@shared/types/ai';

export function useAI() {
  const store = useAIStore();
  const addToast = useUiStore(s => s.addToast);
  const activeTab = useTabsStore(s => s.activeTab());

  useEffect(() => {
    // Load conversations
    ipc.invoke<AIConversation[]>(IPC.AI_CONVERSATION_GET_ALL)
      .then(store.setConversations)
      .catch(console.error);

    // Subscribe to AI chunks
    const offChunk = ipc.on(IPC.AI_CHUNK, (...args: unknown[]) => {
      const { conversationId, delta, done } = args[0] as { conversationId: string; delta: string; done: boolean };
      if (done) {
        store.finalizeStream(conversationId);
      } else {
        store.appendChunk(conversationId, delta);
      }
    });

    // Subscribe to AI errors
    const offError = ipc.on(IPC.AI_ERROR, (...args: unknown[]) => {
      const { message } = args[0] as { conversationId: string; message: string };
      store.setStreaming(false);
      addToast(`AI error: ${message}`, 'error');
    });

    return () => {
      offChunk();
      offError();
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Load messages when active conversation changes
  useEffect(() => {
    if (store.activeConversationId) {
      ipc.invoke<AIMessage[]>(IPC.AI_MESSAGES_GET, { conversationId: store.activeConversationId })
        .then(msgs => store.setMessages(store.activeConversationId!, msgs))
        .catch(console.error);
    }
  }, [store.activeConversationId]); // eslint-disable-line react-hooks/exhaustive-deps

  const createConversation = useCallback(async (): Promise<AIConversation> => {
    const conv = await ipc.invoke<AIConversation>(IPC.AI_CONVERSATION_CREATE, {
      model: store.model,
    });
    const convs = await ipc.invoke<AIConversation[]>(IPC.AI_CONVERSATION_GET_ALL);
    store.setConversations(convs);
    store.setActiveConversation(conv.id);
    return conv;
  }, [store]);

  const selectConversation = useCallback((id: string) => {
    store.setActiveConversation(id);
  }, [store]);

  const deleteConversation = useCallback(async (id: string) => {
    await ipc.invoke(IPC.AI_CONVERSATION_DELETE, { id });
    const convs = await ipc.invoke<AIConversation[]>(IPC.AI_CONVERSATION_GET_ALL);
    store.setConversations(convs);
    if (store.activeConversationId === id) {
      store.setActiveConversation(convs[0]?.id ?? null);
    }
  }, [store]);

  const sendMessage = useCallback(async (content: string) => {
    let convId = store.activeConversationId;
    if (!convId) {
      const conv = await createConversation();
      convId = conv.id;
    }
    store.addUserMessage(convId, content);
    store.setStreaming(true);
    await ipc.invoke(IPC.AI_SEND, { conversationId: convId, content, model: store.model });
  }, [store, createConversation]);

  // Extract the readable text of the current page (real content, not a placeholder).
  const getPageContext = useCallback(async (): Promise<{ title: string; url: string; text: string } | null> => {
    if (!activeTab?.url || activeTab.url.startsWith('vyro://') || activeTab.url === 'about:blank') return null;
    try {
      const art = await ipc.invoke<{ title: string; textContent?: string; excerpt: string; content: string }>(
        IPC.READER_EXTRACT, { url: activeTab.url },
      );
      const text = (art.textContent || art.excerpt || '').replace(/\s+/g, ' ').trim().slice(0, 6000);
      return { title: activeTab.title || art.title, url: activeTab.url, text };
    } catch {
      return null;
    }
  }, [activeTab]);

  const summarizePage = useCallback(async () => {
    if (!activeTab) return;
    let convId = store.activeConversationId;
    if (!convId) {
      const conv = await createConversation();
      convId = conv.id;
    }
    const ctx = await getPageContext();
    const pageText = ctx
      ? `Title: ${ctx.title}\nURL: ${ctx.url}\n\n${ctx.text}`
      : `Page: ${activeTab.title} — ${activeTab.url}`;
    store.setStreaming(true);
    await ipc.invoke(IPC.AI_SUMMARIZE_PAGE, { conversationId: convId, pageText, model: store.model });
  }, [store, createConversation, activeTab, getPageContext]);

  // Ask a question with the current page included as context (context-aware chat).
  const askAboutPage = useCallback(async (question: string) => {
    const ctx = await getPageContext();
    const content = ctx
      ? `Using the current page as context:\n\nTitle: ${ctx.title}\nURL: ${ctx.url}\n\n"""\n${ctx.text}\n"""\n\n${question}`
      : question;
    await sendMessage(content);
  }, [getPageContext, sendMessage]);

  const abortStreaming = useCallback(() => {
    if (store.activeConversationId) {
      ipc.invoke(IPC.AI_ABORT, { conversationId: store.activeConversationId });
      store.setStreaming(false);
    }
  }, [store]);

  const listModels = useCallback((): Promise<OllamaModel[]> => {
    return ipc.invoke<OllamaModel[]>(IPC.AI_MODELS_LIST);
  }, []);

  return {
    conversations: store.conversations,
    activeConversationId: store.activeConversationId,
    messages: store.messages,
    streamingContent: store.streamingContent,
    isStreaming: store.isStreaming,
    model: store.model,
    setModel: store.setModel,
    createConversation,
    selectConversation,
    deleteConversation,
    sendMessage,
    summarizePage,
    askAboutPage,
    getPageContext,
    abortStreaming,
    listModels,
  };
}
