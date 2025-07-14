import React, { useEffect, useState } from 'react';
import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Highlight from '@tiptap/extension-highlight';
import Placeholder from '@tiptap/extension-placeholder';
import Mention from '@tiptap/extension-mention';
import { 
  BoldIcon,
  ItalicIcon,
  UnderlineIcon,
  StrikethroughIcon,
  CodeBracketIcon,
  ListBulletIcon,
  NumberedListIcon,
  ChatBubbleLeftIcon,
  ArrowUturnLeftIcon,
  ArrowUturnRightIcon,
  EyeIcon,
  PencilSquareIcon
} from '@heroicons/react/24/outline';
import { useQuery } from '@tanstack/react-query';
import { getDocumentVariables, type DocumentVariable } from '../../api/documents';

interface DocumentEditorProps {
  content?: string;
  onContentChange?: (content: string) => void;
  readonly?: boolean;
  placeholder?: string;
  className?: string;
}

const MenuBar = ({ editor }: { editor: any }) => {
  if (!editor) {
    return null;
  }

  return (
    <div className="border-b border-gray-200 p-2 flex flex-wrap gap-1">
      <div className="flex items-center space-x-1 border-r border-gray-200 pr-2 mr-2">
        <button
          onClick={() => editor.chain().focus().toggleBold().run()}
          disabled={!editor.can().chain().focus().toggleBold().run()}
          className={`p-2 rounded hover:bg-gray-100 ${
            editor.isActive('bold') ? 'bg-gray-200' : ''
          }`}
          title="Bold"
        >
          <BoldIcon className="h-4 w-4" />
        </button>
        <button
          onClick={() => editor.chain().focus().toggleItalic().run()}
          disabled={!editor.can().chain().focus().toggleItalic().run()}
          className={`p-2 rounded hover:bg-gray-100 ${
            editor.isActive('italic') ? 'bg-gray-200' : ''
          }`}
          title="Italic"
        >
          <ItalicIcon className="h-4 w-4" />
        </button>
        <button
          onClick={() => editor.chain().focus().toggleStrike().run()}
          disabled={!editor.can().chain().focus().toggleStrike().run()}
          className={`p-2 rounded hover:bg-gray-100 ${
            editor.isActive('strike') ? 'bg-gray-200' : ''
          }`}
          title="Strikethrough"
        >
          <StrikethroughIcon className="h-4 w-4" />
        </button>
        <button
          onClick={() => editor.chain().focus().toggleCode().run()}
          disabled={!editor.can().chain().focus().toggleCode().run()}
          className={`p-2 rounded hover:bg-gray-100 ${
            editor.isActive('code') ? 'bg-gray-200' : ''
          }`}
          title="Code"
        >
          <CodeBracketIcon className="h-4 w-4" />
        </button>
      </div>

      <div className="flex items-center space-x-1 border-r border-gray-200 pr-2 mr-2">
        <button
          onClick={() => editor.chain().focus().setParagraph().run()}
          className={`px-3 py-1 text-sm rounded hover:bg-gray-100 ${
            editor.isActive('paragraph') ? 'bg-gray-200' : ''
          }`}
          title="Paragraph"
        >
          P
        </button>
        {[1, 2, 3].map((level) => (
          <button
            key={level}
            onClick={() => editor.chain().focus().toggleHeading({ level }).run()}
            className={`px-3 py-1 text-sm rounded hover:bg-gray-100 ${
              editor.isActive('heading', { level }) ? 'bg-gray-200' : ''
            }`}
            title={`Heading ${level}`}
          >
            H{level}
          </button>
        ))}
      </div>

      <div className="flex items-center space-x-1 border-r border-gray-200 pr-2 mr-2">
        <button
          onClick={() => editor.chain().focus().toggleBulletList().run()}
          className={`p-2 rounded hover:bg-gray-100 ${
            editor.isActive('bulletList') ? 'bg-gray-200' : ''
          }`}
          title="Bullet List"
        >
          <ListBulletIcon className="h-4 w-4" />
        </button>
        <button
          onClick={() => editor.chain().focus().toggleOrderedList().run()}
          className={`p-2 rounded hover:bg-gray-100 ${
            editor.isActive('orderedList') ? 'bg-gray-200' : ''
          }`}
          title="Numbered List"
        >
          <NumberedListIcon className="h-4 w-4" />
        </button>
        <button
          onClick={() => editor.chain().focus().toggleBlockquote().run()}
          className={`p-2 rounded hover:bg-gray-100 ${
            editor.isActive('blockquote') ? 'bg-gray-200' : ''
          }`}
          title="Quote"
        >
          <ChatBubbleLeftIcon className="h-4 w-4" />
        </button>
      </div>

      <div className="flex items-center space-x-1">
        <button
          onClick={() => editor.chain().focus().undo().run()}
          disabled={!editor.can().chain().focus().undo().run()}
          className="p-2 rounded hover:bg-gray-100 disabled:opacity-50"
          title="Undo"
        >
          <ArrowUturnLeftIcon className="h-4 w-4" />
        </button>
        <button
          onClick={() => editor.chain().focus().redo().run()}
          disabled={!editor.can().chain().focus().redo().run()}
          className="p-2 rounded hover:bg-gray-100 disabled:opacity-50"
          title="Redo"
        >
          <ArrowUturnRightIcon className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
};

const VariableSuggestion = React.forwardRef<
  HTMLDivElement,
  { items: DocumentVariable[]; command: (item: DocumentVariable) => void }
>(({ items, command }, ref) => (
  <div
    ref={ref}
    className="bg-white border border-gray-200 rounded-lg shadow-lg max-h-60 overflow-y-auto z-50"
  >
    {items.length ? (
      items.map((item, index) => (
        <button
          key={item.id}
          className="w-full text-left px-3 py-2 hover:bg-gray-100 first:rounded-t-lg last:rounded-b-lg"
          onClick={() => command(item)}
        >
          <div className="font-medium text-sm text-gray-900">{item.display_name}</div>
          <div className="text-xs text-gray-500">{item.path}</div>
          {item.description && (
            <div className="text-xs text-gray-400 mt-1">{item.description}</div>
          )}
        </button>
      ))
    ) : (
      <div className="px-3 py-2 text-sm text-gray-500">No variables found</div>
    )}
  </div>
));

export default function DocumentEditor({
  content = '',
  onContentChange,
  readonly = false,
  placeholder = 'Start writing your document...',
  className = ''
}: DocumentEditorProps) {
  const [isPreviewMode, setIsPreviewMode] = useState(false);

  // Fetch variables for mentions
  const { data: variables = [] } = useQuery({
    queryKey: ['document-variables'],
    queryFn: () => getDocumentVariables()
  });

  const editor = useEditor({
    extensions: [
      StarterKit,
      Highlight,
      Placeholder.configure({
        placeholder
      }),
      Mention.configure({
        HTMLAttributes: {
          class: 'mention',
        },
        suggestion: {
          items: ({ query }: { query: string }) => {
            return variables
              .filter(variable => 
                variable.display_name.toLowerCase().includes(query.toLowerCase()) ||
                variable.path.toLowerCase().includes(query.toLowerCase())
              )
              .slice(0, 10);
          },
          render: () => {
            let component: any;
            let popup: any;

            return {
              onStart: (props: any) => {
                component = new ReactRenderer(VariableSuggestion, {
                  props,
                  editor: props.editor,
                });

                if (!props.clientRect) {
                  return;
                }

                popup = tippy('body', {
                  getReferenceClientRect: props.clientRect,
                  appendTo: () => document.body,
                  content: component.element,
                  showOnCreate: true,
                  interactive: true,
                  trigger: 'manual',
                  placement: 'bottom-start',
                });
              },

              onUpdate(props: any) {
                component.updateProps(props);

                if (!props.clientRect) {
                  return;
                }

                popup[0].setProps({
                  getReferenceClientRect: props.clientRect,
                });
              },

              onKeyDown(props: any) {
                if (props.event.key === 'Escape') {
                  popup[0].hide();
                  return true;
                }

                return component.ref?.onKeyDown(props);
              },

              onExit() {
                popup[0].destroy();
                component.destroy();
              },
            };
          },
        },
      }),
    ],
    content,
    editable: !readonly,
    onUpdate: ({ editor }) => {
      if (onContentChange) {
        onContentChange(editor.getHTML());
      }
    },
  });

  useEffect(() => {
    if (editor && content !== editor.getHTML()) {
      editor.commands.setContent(content);
    }
  }, [content, editor]);

  return (
    <div className={`border border-gray-200 rounded-lg overflow-hidden ${className}`}>
      {/* Toolbar */}
      {!readonly && !isPreviewMode && <MenuBar editor={editor} />}
      
      {/* Mode Toggle */}
      {!readonly && (
        <div className="border-b border-gray-200 p-2 flex justify-between items-center bg-gray-50">
          <div className="flex items-center space-x-2">
            <button
              onClick={() => setIsPreviewMode(false)}
              className={`px-3 py-1 text-sm rounded ${
                !isPreviewMode ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              <PencilSquareIcon className="h-4 w-4 inline mr-1" />
              Edit
            </button>
            <button
              onClick={() => setIsPreviewMode(true)}
              className={`px-3 py-1 text-sm rounded ${
                isPreviewMode ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              <EyeIcon className="h-4 w-4 inline mr-1" />
              Preview
            </button>
          </div>
          
          <div className="text-xs text-gray-500">
            Type @ to insert variables
          </div>
        </div>
      )}

      {/* Editor Content */}
      <div className="prose prose-sm max-w-none p-4 min-h-[400px] focus-within:outline-none">
        {isPreviewMode ? (
          <div 
            className="prose prose-sm max-w-none"
            dangerouslySetInnerHTML={{ __html: editor?.getHTML() || '' }}
          />
        ) : (
          <EditorContent editor={editor} />
        )}
      </div>

      {/* Variable Help */}
      {!readonly && !isPreviewMode && (
        <div className="border-t border-gray-200 p-2 bg-gray-50">
          <div className="flex items-center justify-between text-xs text-gray-500">
            <div>
              <span className="font-medium">Tips:</span> Type @ to insert variables, use # for headings, * for lists
            </div>
            <div>
              {editor?.storage.characterCount?.characters() || 0} characters
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// Import ReactRenderer and tippy if available
let ReactRenderer: any;
let tippy: any;

try {
  ReactRenderer = require('@tiptap/react').ReactRenderer;
  tippy = require('tippy.js').default;
} catch (error) {
  // Fallback if dependencies not available
  console.warn('TipTap ReactRenderer or tippy.js not available:', error);
}