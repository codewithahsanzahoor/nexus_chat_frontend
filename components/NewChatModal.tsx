import React from 'react';
import { User } from '../types';

interface NewChatModalProps {
  users: User[];
  onClose: () => void;
  onSelect: (user: User) => void;
}

const NewChatModal: React.FC<NewChatModalProps> = ({ users, onClose, onSelect }) => {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <div className="w-full max-w-md bg-background-dark border border-primary/20 rounded-xl shadow-2xl overflow-hidden glass-effect animate-in slide-in-from-bottom-4 duration-300">
        <div className="px-6 py-5 border-b border-primary/10 flex items-center justify-between">
          <div>
            <h2 className="text-xl font-bold text-white">New Chat</h2>
            <p className="text-xs text-slate-400 mt-1">Select a user to start a direct conversation</p>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-primary transition-colors">
            <span className="material-icons-round">close</span>
          </button>
        </div>

        <div className="h-80 overflow-y-auto p-4 space-y-2">
          {users.length === 0 && (
            <p className="text-sm text-slate-500 text-center py-8">No users available</p>
          )}
          {[...users].sort((a, b) => Number(!!b.isBot) - Number(!!a.isBot)).map(user => (
            <div
              key={user._id}
              onClick={() => onSelect(user)}
              className="flex items-center p-3 rounded-lg border border-transparent hover:bg-white/5 cursor-pointer transition-all"
            >
              <div className="relative">
                <img src={user.avatar || 'https://picsum.photos/seed/user/200'} alt={user.name} className="w-10 h-10 rounded-lg object-cover" />
                {user.status === 'online' && (
                  <div className="absolute -bottom-1 -right-1 w-3 h-3 bg-primary border-2 border-background-dark rounded-full"></div>
                )}
              </div>
              <div className="ml-3 flex-1">
                <p className="text-sm font-semibold text-white">{user.name}</p>
                <p className={`text-xs ${user.status === 'online' ? 'text-primary' : 'text-slate-500'}`}>
                  {user.status === 'online' ? 'Online' : 'Offline'}
                </p>
              </div>
              <span className="material-icons-round text-slate-500">chat</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default NewChatModal;
