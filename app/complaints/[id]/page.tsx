// app/complaints/[id]/page.tsx
'use client';

import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useParams, useRouter } from 'next/navigation';
import { useAuth } from '@/providers/auth';
import { Card } from '@/components/Card';
import { Badge } from '@/components/Badge';
import { Button } from '@/components/Button';
import { toast } from 'sonner';
import { fetchComplaintById, addComment, updateComplaint, updateComplaintStatus, uploadFile, fetchMembers, assignComplaint } from '@/lib/api';
import { getApiOrigin } from '@/lib/api/config';
import type { ComplaintStatus, StatusHistory } from '@/types';
import { getComplaintStatusClasses, getComplaintStatusLabel, COMPLAINT_STATUS_DESCRIPTIONS, getNextComplaintStatuses } from '@/lib/complaint-status';
import { useSocket } from '@/providers/socket';
import {
  ArrowLeft, MapPin, Calendar, User, Eye, AlertCircle, Send,
  Paperclip, Download, MessageSquare, Lock, CheckCircle, Clock,
  TrendingUp, XCircle, Edit, Save, X, Upload, FileText, Image as ImageIcon,
  UserCheck, ShieldAlert, Mail, Phone, Maximize2
} from 'lucide-react';

// Helper function to format file size
const formatFileSize = (bytes: number): string => {
  if (!bytes || isNaN(bytes) || bytes === 0) return '0 KB';
  if (bytes < 1024) return bytes + ' B';
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
  return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
};

// ✅ Image Preview Modal Component
function ImagePreviewModal({ src, alt, title, onClose }: { src: string; alt: string; title?: string; onClose: () => void }) {
  return (
    <div 
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/90 backdrop-blur-md p-4"
      onClick={onClose}
    >
      <div 
        className="relative max-w-5xl max-h-[90vh] w-full"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          onClick={onClose}
          className="absolute -top-12 right-0 text-white hover:text-gray-300 transition-colors p-2"
        >
          <X className="w-8 h-8" />
        </button>
        <div className="bg-black/50 rounded-2xl overflow-hidden">
          <img
            src={src}
            alt={alt}
            className="w-full h-auto max-h-[80vh] object-contain"
          />
        </div>
        {title && (
          <div className="mt-4 text-white text-center">
            <h3 className="text-xl font-bold">{title}</h3>
          </div>
        )}
      </div>
    </div>
  );
}

export default function ComplaintDetailPage() {
  const params = useParams();
  const router = useRouter();
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const complaintId = params.id as string;
  const isSuperAdmin = user?.role === 'SUPER_ADMIN';
  const isStudent = user?.role === 'STUDENT' || user?.role === 'CLASS_REP';
  const isStaff = !isStudent;

  const [newComment, setNewComment] = useState('');
  const [isInternal, setIsInternal] = useState(false);
  const [editingStatus, setEditingStatus] = useState(false);
  const [selectedStatus, setSelectedStatus] = useState<ComplaintStatus | ''>('');
  const [resolutionNotes, setResolutionNotes] = useState('');
  const [editingAssignee, setEditingAssignee] = useState(false);
  const [selectedAssignee, setSelectedAssignee] = useState('');
  const [uploadingFile, setUploadingFile] = useState(false);
  const [previewImage, setPreviewImage] = useState<{ src: string; alt: string; title?: string } | null>(null);
  const [commentFile, setCommentFile] = useState<File | null>(null);
  const commentFileInputRef = React.useRef<HTMLInputElement | null>(null);

  // Socket
  const { complaintsSocket, isConnectedComplaints } = useSocket();
  const [typingUsers, setTypingUsers] = useState<Array<{ id: string; name: string }>>([]);
  const typingExpiryRef = React.useRef<Map<string, number>>(new Map());
  const typingTimerRef = React.useRef<number | null>(null);
  const isTypingRef = React.useRef(false);

  // Socket listeners: join complaint room, handle incoming events
  React.useEffect(() => {
  if (!complaintsSocket) return;

  const emitJoin = () => {
    if (!complaintsSocket || !isConnectedComplaints) return;
    try {
      // DEBUG: console.debug('[socket] Emitting joinComplaint', complaintId);
      complaintsSocket.emit('joinComplaint', { complaintId });
    } catch (e) {
      console.warn('[socket] join emit failed', e);
    }
  };

  // Listen for server's join response so we can surface authorization issues
  const handleJoinResponse = (data: any) => {
    if (!data) return;
    if (!data.success) {
      console.warn('[socket] joinComplaint rejected:', data.message);
      // Optionally show a toast for debugging; comment out in production if noisy
      // toast.error(`Socket join failed: ${data.message}`);
    } else {
      // DEBUG: console.debug('[socket] joined complaint room', complaintId);
    }
  };

  // Re-emit join on connect (handles reconnects)
  const onConnect = () => emitJoin();

  // Attach listeners
  complaintsSocket.on('joinComplaint:response', handleJoinResponse);
  complaintsSocket.on('connect', onConnect);

  // Attempt initial join
  emitJoin();

  const handleComplaintUpdated = (payload: any) => {
     // DEBUG: console.debug('[socket] complaint:updated payload', payload);
     if (!payload || payload.id !== complaintId) return;
     // Merge into query cache
     queryClient.setQueryData(['complaint', complaintId], (old: any) => {
       if (!old) return payload;
       return { ...old, ...payload };
     });
     queryClient.invalidateQueries({ queryKey: ['complaints'] });
   };

   const handleCommentCreated = (payload: any) => {
     // DEBUG: console.debug('[socket] comment:created payload', payload);
     if (!payload || payload.complaintId !== complaintId) return;
     queryClient.setQueryData(['complaint', complaintId], (old: any) => {
       if (!old) return { comments: [payload] };
       const existingComments = Array.isArray(old.comments) ? old.comments : [];
       // Dedupe
       if (existingComments.find((c: any) => c.id === payload.id)) return old;
       return { ...old, comments: [...existingComments, payload] };
     });
     // optional: invalidate list
     queryClient.invalidateQueries({ queryKey: ['complaints'] });
   }; 
   const handleTyping = (data: { userId: string; displayName?: string; isTyping: boolean; complaintId?: string }) => {
     if (!data || data.complaintId !== complaintId || data.userId === user?.id) return;
     const existingTimer = typingExpiryRef.current.get(data.userId);
     if (existingTimer) window.clearTimeout(existingTimer);
     setTypingUsers((prev) => {
       if (data.isTyping) {
         if (prev.some((person) => person.id === data.userId)) {
           return prev.map((person) => person.id === data.userId ? { ...person, name: data.displayName || person.name } : person);
         }
         return [...prev, { id: data.userId, name: data.displayName || 'A user' }];
       } else {
         return prev.filter((person) => person.id !== data.userId);
       }
     });
     if (data.isTyping) {
       const timer = window.setTimeout(() => {
         typingExpiryRef.current.delete(data.userId);
         setTypingUsers((prev) => prev.filter((person) => person.id !== data.userId));
       }, 7000);
       typingExpiryRef.current.set(data.userId, timer);
     } else {
       typingExpiryRef.current.delete(data.userId);
     }
   };
 
   complaintsSocket.on('complaint:updated', handleComplaintUpdated);
   complaintsSocket.on('comment:created', handleCommentCreated);
   complaintsSocket.on('comment:typing', handleTyping);
 
   return () => {
     typingExpiryRef.current.forEach((timer) => window.clearTimeout(timer));
     typingExpiryRef.current.clear();
     setTypingUsers([]);
     try { complaintsSocket.emit('leaveComplaint', { complaintId }); } catch (e) {}
     complaintsSocket.off('complaint:updated', handleComplaintUpdated);
     complaintsSocket.off('comment:created', handleCommentCreated);
     complaintsSocket.off('comment:typing', handleTyping);
     complaintsSocket.off('joinComplaint:response', handleJoinResponse);
     complaintsSocket.off('connect', onConnect);
   };
  }, [complaintsSocket, isConnectedComplaints, complaintId, user?.id]);

  // Fetch Complaint Details
  const { data: complaint, isLoading, refetch } = useQuery({
    queryKey: ['complaint', complaintId],
    queryFn: () => fetchComplaintById(complaintId),
  });

  // Fetch SRC/Admin Members for Assignment
  // Staff (non-students) can manage (update status, upload attachments). Only SUPER_ADMIN may assign.
  const canManage = !isStudent;
  const { data: members = [] } = useQuery({
    queryKey: ['members'],
    queryFn: () => fetchMembers ? fetchMembers() : Promise.resolve([]),
    enabled: isSuperAdmin,
  });

  // Mutation: Add Comment
  const addCommentMutation = useMutation({
    mutationFn: ({ content, isInternal }: { content: string; isInternal: boolean }) =>
      addComment(complaintId, content, isInternal),
    onSuccess: () => {
      toast.success('Comment added successfully');
      setNewComment('');
      setIsInternal(false);
      queryClient.invalidateQueries({ queryKey: ['complaint', complaintId] });
      refetch();
    },
    onError: (error: any) => {
      toast.error('Failed to add comment', {
        description: error.customMessage || error.message,
      });
    },
  });

  // Mutation: Update Status
  const updateStatusMutation = useMutation({
    mutationFn: (payload: { status: ComplaintStatus; resolutionNotes?: string }) =>
      updateComplaintStatus(complaintId, payload.status, payload.resolutionNotes),
    onSuccess: (updatedData) => {
      toast.success(`Status updated to ${getComplaintStatusLabel(updatedData.status)}`);
      setEditingStatus(false);
      setResolutionNotes('');
      queryClient.invalidateQueries({ queryKey: ['complaint', complaintId] });
      queryClient.invalidateQueries({ queryKey: ['complaints'] });
      refetch();
    },
    onError: (error: any) => {
      const message = error.response?.data?.message || error.customMessage || "Permission Denied";
      toast.error('Update Failed', {
        description: Array.isArray(message) ? message.join(', ') : message,
      });
    },
  });

  // Mutation: Assign Complaint
  const assignMutation = useMutation({
    mutationFn: (assignedToId: string) => 
      assignComplaint ? assignComplaint(complaintId, assignedToId) : updateComplaint(complaintId, { assignedToId }),
    onSuccess: () => {
      toast.success('Complaint assigned successfully');
      setEditingAssignee(false);
      queryClient.invalidateQueries({ queryKey: ['complaint', complaintId] });
      queryClient.invalidateQueries({ queryKey: ['complaints'] });
      refetch();
    },
    onError: (error: any) => {
      const message = error.response?.data?.message || error.customMessage || "Assignment Failed";
      toast.error('Assignment Failed', {
        description: Array.isArray(message) ? message.join(', ') : message,
      });
    },
  });

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadingFile(true);
    try {
      await uploadFile(file, complaintId);
      toast.success('File uploaded successfully');
      queryClient.invalidateQueries({ queryKey: ['complaint', complaintId] });
      refetch();
    } catch (error: any) {
      toast.error('Failed to upload file', {
        description: error.customMessage || error.message,
      });
    } finally {
      setUploadingFile(false);
      e.target.value = '';
    }
  };

  // New: handle comment file selection
  const handleCommentFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] || null;
    setCommentFile(file);
  };

  // Typing indicator emit helpers
  const emitTypingStart = () => {
    if (!complaintsSocket || !isConnectedComplaints) return;
    if (isTypingRef.current) return;
    isTypingRef.current = true;
    try {
      complaintsSocket.emit('typing:start', { complaintId });
    } catch (e) {}
  };
  const emitTypingStop = () => {
    if (!complaintsSocket || !isConnectedComplaints) return;
    if (!isTypingRef.current) return;
    isTypingRef.current = false;
    try {
      complaintsSocket.emit('typing:stop', { complaintId });
    } catch (e) {}
  };

  // Enhanced: create comment and optionally attach file to the comment
  const handleAddComment = async () => {
    if (!newComment.trim()) {
      toast.error('Comment cannot be empty');
      return;
    }

    try {
      // 1) Create the comment
      const created = await addComment(complaintId, newComment, isInternal);
      toast.success('Comment added successfully');
      setNewComment('');
      setIsInternal(false);
      // stop typing indicator
      emitTypingStop();

      // 2) If a file is selected, upload it attached to the comment
      if (commentFile) {
        setUploadingFile(true);
        try {
          await uploadFile(commentFile, undefined, created.id);
          toast.success('Attachment uploaded with comment');
        } catch (err: any) {
          toast.error('Failed to upload comment attachment', { description: err.customMessage || err.message });
        } finally {
          setUploadingFile(false);
          setCommentFile(null);
          if (commentFileInputRef.current) commentFileInputRef.current.value = '';
        }
      }

      // Refresh
      queryClient.invalidateQueries({ queryKey: ['complaint', complaintId] });
      refetch();
    } catch (err: any) {
        toast.error('Failed to add comment', { description: err.customMessage || err.message });
      }
    };


  const handleStatusUpdate = () => {
    if (!selectedStatus) {
      toast.error('Please select a status');
      return;
    }
    updateStatusMutation.mutate({ 
      status: selectedStatus, 
      ...(resolutionNotes ? { resolutionNotes } : {}) 
    });
  };

  const handleAssignUpdate = () => {
    if (!selectedAssignee) {
      toast.error('Please select a team member');
      return;
    }
    assignMutation.mutate(selectedAssignee);
  };

  const handleRefresh = () => {
    refetch();
    queryClient.invalidateQueries({ queryKey: ['complaint', complaintId] });
    toast.success('Refreshed');
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'SUBMITTED': return <Clock className="w-5 h-5" />;
      case 'UNDER_REVIEW': return <ShieldAlert className="w-5 h-5" />;
      case 'IN_PROGRESS': return <TrendingUp className="w-5 h-5" />;
      case 'RESOLVED': return <CheckCircle className="w-5 h-5" />;
      default: return <AlertCircle className="w-5 h-5" />;
    }
  };

  const getStatusColor = (status: string) => {
    return getComplaintStatusClasses(status);
  };

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case 'LOW': return 'bg-blue-100 text-blue-700 border-blue-200';
      case 'MEDIUM': return 'bg-yellow-100 text-yellow-700 border-yellow-200';
      case 'HIGH': return 'bg-orange-100 text-orange-700 border-orange-200';
      case 'URGENT': return 'bg-red-100 text-red-700 border-red-200';
      default: return 'bg-gray-100 text-gray-700';
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-gray-50">
        <div className="text-center space-y-4">
          <div className="w-16 h-16 border-4 border-green-200 border-t-green-600 rounded-full animate-spin mx-auto" />
          <p className="text-gray-600 font-medium">Loading complaint details...</p>
        </div>
      </div>
    );
  }

  if (!complaint) {
    return (
      <div className="flex items-center justify-center min-h-screen p-4 sm:p-6 bg-gray-50">
        <Card className="p-8 sm:p-12 max-w-md text-center border-0 shadow-xl">
          <AlertCircle className="w-16 h-16 text-red-500 mx-auto mb-4" />
          <h3 className="text-xl font-bold text-gray-900 mb-2">Complaint Not Found</h3>
          <p className="text-gray-600 mb-6">The complaint you're looking for doesn't exist or has been removed.</p>
          <Button onClick={() => router.back()} className="w-full bg-green-600 text-white hover:bg-green-700">Go Back</Button>
        </Card>
      </div>
    );
  }

  // Determine if user can see author details (only Super Admin)
  const canSeeAuthorDetails = isSuperAdmin;
  const authorName = complaint.isAnonymous && !canSeeAuthorDetails ? 'Anonymous Student' : complaint.author?.name || 'Unknown User';
  const authorEmail = complaint.isAnonymous && !canSeeAuthorDetails ? null : complaint.author?.email;
  const authorStudentId = complaint.isAnonymous && !canSeeAuthorDetails ? null : complaint.author?.studentId;

  // Filter comments based on user role
  const visibleComments = complaint.comments?.filter((comment: any) => {
    if (comment.isInternal && isStudent) {
      return false;
    }
    return true;
  }) || [];

  // Students should not see assignedTo information
  const showAssignedTo = !isStudent;
  const nextStatusOptions = getNextComplaintStatuses(
    complaint.status,
    user?.role,
    complaint.assignedUnit,
  );

  // Socket listeners moved earlier to ensure hooks are stable across renders

  // Get image/attachment URL with robust base URL handling to avoid mixed-content issues
  const getImageUrl = (url: string) => {
    if (!url) return '';
    try {
      const base = getApiOrigin();
      if (url.startsWith('http://') || url.startsWith('https://')) {
        const imageUrl = new URL(url);
        const apiHost = new URL(base).hostname;
        if (
          typeof window !== 'undefined' &&
          window.location.protocol === 'https:' &&
          imageUrl.hostname === apiHost
        ) {
          imageUrl.protocol = 'https:';
        }
        return imageUrl.toString();
      }

      if (url.startsWith('/')) return `${base}${url}`;
      if (url.startsWith('uploads/')) return `${base}/${url}`;
      return `${base}/uploads/${url}`;
    } catch {
      return '';
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 p-3 sm:p-6 md:p-8">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-white p-4 sm:p-6 rounded-2xl border border-gray-100 shadow-sm">
          <div className="flex items-center gap-3 w-full sm:w-auto">
            <Button variant="secondary" onClick={() => router.back()} className="flex items-center gap-2 shrink-0 border border-gray-200">
              <ArrowLeft className="w-4 h-4" />
              Back
            </Button>
            <h1 className="text-lg sm:text-2xl font-bold text-gray-900 truncate flex-1">{complaint.title}</h1>
          </div>
          <div className="flex items-center gap-2 shrink-0 self-start sm:self-auto">
            <Button variant="secondary" onClick={handleRefresh} className="flex items-center gap-1 border border-gray-200 text-sm">
              <Clock className="w-4 h-4" />
              Refresh
            </Button>
            <Badge className={`${getStatusColor(complaint.status)} flex items-center gap-1.5 px-3.5 py-2 border text-sm font-semibold`}>
              {getStatusIcon(complaint.status)}
              {getComplaintStatusLabel(complaint.status)}
            </Badge>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Main Content */}
          <div className="lg:col-span-2 space-y-6">
            {/* Description Card */}
            <Card className="p-4 sm:p-6 md:p-8 border-0 shadow-md bg-white">
              <div className="flex items-center gap-3 mb-6">
                <div className={`p-3 ${getPriorityColor(complaint.priority)} rounded-xl shrink-0`}>
                  <AlertCircle className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-lg md:text-xl font-bold text-gray-900">Complaint Description</h2>
                  <p className="text-sm text-gray-600">Priority: <span className="font-semibold">{complaint.priority}</span></p>
                  <p className="text-xs text-gray-500 mt-1">{COMPLAINT_STATUS_DESCRIPTIONS[complaint.status]}</p>
                </div>
              </div>

              <div className="prose max-w-none">
                <p className="text-gray-700 leading-relaxed whitespace-pre-wrap">{complaint.description}</p>
              </div>

              {canSeeAuthorDetails && complaint.author && (
                <div className="mt-6 p-4 bg-green-50 rounded-xl border border-green-200">
                  <h4 className="text-sm font-bold text-gray-700 mb-2 flex items-center gap-2">
                    <User className="w-4 h-4 text-green-600" />
                    Author Details (Super Admin Only)
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-sm">
                    <p className="text-gray-700"><strong>Name:</strong> {complaint.author.name}</p>
                    {complaint.author.email && <p className="text-gray-700"><strong>Email:</strong> {complaint.author.email}</p>}
                    {complaint.author.studentId && <p className="text-gray-700"><strong>Student ID:</strong> {complaint.author.studentId}</p>}
                    {complaint.author.department?.name && <p className="text-gray-700"><strong>Department:</strong> {complaint.author.department.name}</p>}
                  </div>
                </div>
              )}

              {Array.isArray(complaint.tags) && complaint.tags.length > 0 && (
                <div className="flex flex-wrap gap-2 mt-6 pt-6 border-t border-gray-100">
                  {complaint.tags.map((tag: string, idx: number) => (
                    <span key={idx} className="px-3 py-1 bg-green-50 text-green-700 border border-green-200 text-xs font-semibold rounded-full">
                      #{tag}
                    </span>
                  ))}
                </div>
              )}
            </Card>

            {/* ✅ Enhanced Attachments Display with Preview */}
            {complaint.attachments && complaint.attachments.length > 0 && (
              <Card className="p-4 sm:p-6 md:p-8 border-0 shadow-md bg-white">
                <div className="flex items-center justify-between mb-6">
                  <h3 className="text-lg font-bold text-gray-900 flex items-center gap-2">
                    <Paperclip className="w-5 h-5 text-green-600" />
                    Attachments ({complaint.attachments.length})
                  </h3>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {complaint.attachments.map((attachment: any) => {
                    const isImage = attachment.fileType?.includes('image') || 
                                   attachment.fileType?.includes('jpeg') || 
                                   attachment.fileType?.includes('png') ||
                                   attachment.fileName?.match(/\.(jpg|jpeg|png|gif|webp)$/i);
                    const fileUrl = attachment.fileUrl || attachment.url;
                    // Use backend redirect endpoint which enforces auth/authorization and returns a signed URL
                    const fullUrl = `/api/files/attachments/${attachment.id}/redirect`;

                    return (
                      <div key={attachment.id} className="flex items-center gap-4 p-4 bg-gray-50 rounded-xl border border-gray-100 hover:border-green-300 transition-colors group">
                        {isImage ? (
                          <div 
                            className="relative w-16 h-16 rounded-lg overflow-hidden cursor-pointer flex-shrink-0 group/image"
                            onClick={() => setPreviewImage({ 
                              src: fullUrl, 
                              alt: attachment.fileName,
                              title: attachment.fileName 
                            })}
                          >
                            <img
                              src={fullUrl}
                              alt={attachment.fileName}
                              className="w-full h-full object-cover"
                            />
                            <div className="absolute inset-0 bg-black/0 group-hover/image:bg-black/40 transition-all duration-300 flex items-center justify-center">
                              <Maximize2 className="w-4 h-4 text-white opacity-0 group-hover/image:opacity-100 transition-opacity" />
                            </div>
                          </div>
                        ) : (
                          <div className="p-3 bg-green-100 rounded-lg shrink-0">
                            <FileText className="w-5 h-5 text-green-700" />
                          </div>
                        )}
                        <div className="flex-1 min-w-0">
                          <p className="font-medium text-gray-900 truncate text-sm">{attachment.fileName}</p>
                          <p className="text-xs text-gray-500">
                            {formatFileSize(attachment.fileSize)}
                          </p>
                        </div>
                        <a
                          href={fullUrl}
                                                  download={attachment.fileName}
                          className="p-2 bg-white rounded-lg border border-gray-200 hover:border-green-500 hover:bg-green-50 transition-colors shrink-0"
                          aria-label={`Download ${attachment.fileName}`}
                        >
                          <Download className="w-4 h-4 text-gray-600 hover:text-green-600" />
                        </a>
                      </div>
                    );
                  })}
                </div>
              </Card>
            )}

            {/* Comments Thread */}
            <Card className="p-4 sm:p-6 md:p-8 border-0 shadow-md bg-white">
              <h3 className="text-lg font-bold text-gray-900 mb-6 flex items-center gap-2">
                <MessageSquare className="w-5 h-5 text-green-600" />
                Comments ({visibleComments.length})
              </h3>

              <div className="space-y-4 mb-6 max-h-[500px] overflow-y-auto pr-1">
                {visibleComments.length > 0 ? (
                  visibleComments.map((comment: any) => {
                    const isInternalComment = comment.isInternal === true;
                    
                    return (
                      <div
                        key={comment.id}
                        className={`p-4 rounded-xl transition-all ${
                          isInternalComment
                            ? 'bg-amber-50/70 border border-amber-200'
                            : 'bg-gray-50 border border-gray-100'
                        }`}
                      >
                        <div className="flex flex-col sm:flex-row sm:items-start gap-3">
                          <div className="w-9 h-9 bg-gradient-to-br from-green-600 to-green-700 rounded-full flex items-center justify-center text-white text-sm font-bold shrink-0">
                            {comment.author?.name?.charAt(0).toUpperCase() || 'U'}
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                              <div className="flex items-center gap-2">
                                <span className="font-semibold text-gray-900 text-sm">
                                  {comment.author?.name || 'Unknown'}
                                </span>
                                <Badge variant="secondary" className="text-[11px] px-2 py-0.5 bg-gray-200 text-gray-700">
                                  {comment.author?.role?.replace('_', ' ') || 'User'}
                                </Badge>
                                {isInternalComment && (
                                  <Badge className="bg-amber-100 text-amber-800 border border-amber-300 text-[11px] px-2 py-0.5 flex items-center gap-1 font-medium">
                                    <Lock className="w-3 h-3" />
                                    Internal
                                  </Badge>
                                )}
                              </div>
                              <span className="text-xs text-gray-400">
                                {new Date(comment.createdAt).toLocaleString()}
                              </span>
                            </div>
                            <p className="text-gray-700 text-sm leading-relaxed break-words">{comment.content}</p>
                          </div>
                        </div>
                      </div>
                    );
                  })
                ) : (
                  <div className="text-center py-10 bg-gray-50 rounded-xl border border-dashed border-gray-200">
                    <MessageSquare className="w-8 h-8 text-gray-300 mx-auto mb-2" />
                    <p className="text-sm text-gray-500">No comments yet. Be the first to start the conversation!</p>
                  </div>
                )}
              </div>

              {/* Add Comment Form */}
              <div className="space-y-4 pt-6 border-t border-gray-100">
                {typingUsers.length > 0 && (
                  <div className="text-xs text-gray-500 italic" role="status">
                    {typingUsers.length > 2 ? `${typingUsers.length} people are typing...` : `${typingUsers.map((person) => person.name).join(' and ')} ${typingUsers.length === 1 ? 'is' : 'are'} typing...`}
                  </div>
                )}
                <textarea
                  value={newComment}
                  onChange={(e) => {
                    setNewComment(e.target.value);
                    // typing indicator: start & debounce stop
                    emitTypingStart();
                    if (typingTimerRef.current) window.clearTimeout(typingTimerRef.current as any);
                    typingTimerRef.current = window.setTimeout(() => {
                      emitTypingStop();
                      typingTimerRef.current = null;
                    }, 1500);
                  }}
                  placeholder={isStudent ? "Type your response here..." : "Type your response here... (check Internal Note for staff-only comments)"}
                  rows={4}
                  aria-label="Add comment text"
                  className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl focus:bg-white focus:border-green-500 focus:ring-4 focus:ring-green-500/10 outline-none transition-all resize-none text-sm text-gray-900 placeholder:text-gray-400"
                />

                {!isStudent && (
                  <label className="flex items-start sm:items-center gap-3 p-3.5 bg-amber-50/50 border border-amber-200/80 rounded-xl cursor-pointer hover:bg-amber-50 transition-colors">
                    <input
                      type="checkbox"
                      checked={isInternal}
                      onChange={(e) => setIsInternal(e.target.checked)}
                      className="mt-0.5 sm:mt-0 w-4 h-4 text-amber-600 rounded focus:ring-amber-500 shrink-0"
                    />
                    <div className="flex-1 text-xs sm:text-sm">
                      <span className="font-semibold text-gray-900 flex items-center gap-1.5">
                        <Lock className="w-3.5 h-3.5 text-amber-700" /> Internal Note
                      </span>
                      <span className="text-gray-500 block sm:inline sm:ml-1">
                        (Only visible to staff and system administrators)
                      </span>
                    </div>
                  </label>
                )}

                <Button
                  onClick={handleAddComment}
                  disabled={addCommentMutation.isPending || !newComment.trim()}
                  className="w-full flex items-center justify-center gap-2 bg-green-600 text-white hover:bg-green-700 py-3 text-sm font-semibold rounded-xl"
                >
                  <Send className="w-4 h-4" />
                  {addCommentMutation.isPending ? 'Posting...' : 'Post Comment'}
                </Button>
              </div>
            </Card>
          </div>

          {/* Sidebar */}
          <div className="space-y-6">
            {/* Details Card */}
            <Card className="p-4 sm:p-6 border-0 shadow-md bg-white">
              <h3 className="font-bold text-gray-900 mb-4 flex items-center gap-2 text-base">
                <AlertCircle className="w-5 h-5 text-green-600 shrink-0" />
                Complaint Summary
              </h3>

              <div className="space-y-4 text-sm">
                <div>
                  <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-1">Category</p>
                  <Badge variant="secondary" className="px-3 py-1 bg-indigo-50 text-indigo-700 border border-indigo-200 text-xs font-semibold">
                    {complaint.category?.name || 'General'}
                  </Badge>
                </div>

                <div>
                  <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-1">Priority</p>
                  <Badge className={`${getPriorityColor(complaint.priority)} px-3 py-1 text-xs font-semibold border`}>
                    {complaint.priority}
                  </Badge>
                </div>

                {showAssignedTo && (
                  <div>
                    <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-1">Assigned To</p>
                    {complaint.assignedTo ? (
                      <p className="font-semibold text-gray-900 flex items-center gap-2">
                        <UserCheck className="w-4 h-4 text-green-600 shrink-0" />
                        {complaint.assignedTo.name}
                      </p>
                    ) : (
                      <p className="text-gray-400 italic flex items-center gap-1.5">
                        <ShieldAlert className="w-4 h-4 text-amber-500 shrink-0" /> Unassigned
                      </p>
                    )}
                  </div>
                )}

                {complaint.location && (
                  <div>
                    <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-1">Location</p>
                    <p className="font-medium text-gray-800 flex items-start gap-2">
                      <MapPin className="w-4 h-4 text-gray-400 shrink-0 mt-0.5" />
                      <span className="break-words">{complaint.location}</span>
                    </p>
                  </div>
                )}

                <div className="pt-3 border-t border-gray-100">
                  <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-1">Submitted By</p>
                  <p className="font-medium text-gray-800 flex items-center gap-2">
                    <User className="w-4 h-4 text-gray-400 shrink-0" />
                    {authorName}
                  </p>
                  {canSeeAuthorDetails && authorEmail && (
                    <p className="text-xs text-gray-500 flex items-center gap-1 mt-1">
                      <Mail className="w-3 h-3" />
                      {authorEmail}
                    </p>
                  )}
                  {canSeeAuthorDetails && authorStudentId && (
                    <p className="text-xs text-gray-500 flex items-center gap-1">
                      <User className="w-3 h-3" />
                      ID: {authorStudentId}
                    </p>
                  )}
                </div>

                <div>
                  <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-1">Created</p>
                  <p className="font-medium text-gray-800 flex items-center gap-2">
                    <Calendar className="w-4 h-4 text-gray-400 shrink-0" />
                    {new Date(complaint.createdAt).toLocaleString()}
                  </p>
                </div>

                <div>
                  <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-1">Last Updated</p>
                  <p className="font-medium text-gray-800 flex items-center gap-2">
                    <Clock className="w-4 h-4 text-gray-400 shrink-0" />
                    {new Date(complaint.updatedAt).toLocaleString()}
                  </p>
                </div>

                {complaint.resolvedAt && (
                  <div>
                    <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-1">Resolved On</p>
                    <p className="font-medium text-green-700 flex items-center gap-2">
                      <CheckCircle className="w-4 h-4 shrink-0" />
                      {new Date(complaint.resolvedAt).toLocaleString()}
                    </p>
                  </div>
                )}

                <div>
                  <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-1">Views</p>
                  <p className="font-medium text-gray-800 flex items-center gap-2">
                    <Eye className="w-4 h-4 text-gray-400 shrink-0" />
                    {complaint.viewCount || 0}
                  </p>
                </div>
              </div>
            </Card>

            {/* Admin Management Panel - Only for Staff */}
            {canManage && (
              <Card className="p-4 sm:p-6 border-0 shadow-md bg-white">
                <h3 className="font-bold text-gray-900 mb-4 flex items-center gap-2 text-base">
                  <Edit className="w-5 h-5 text-green-600 shrink-0" />
                  Admin Management Panel
                </h3>

                <div className="space-y-4">
                  {/* Status Management */}
                  <div>
                    <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2 block">Update Status</label>
                    {editingStatus ? (
                      <div className="space-y-3 bg-gray-50 p-3.5 rounded-xl border border-gray-200">
                        <select
                          value={selectedStatus}
                          onChange={(e) => setSelectedStatus(e.target.value as ComplaintStatus | '')}
                          aria-label="Select complaint status"
                          className="w-full px-3.5 py-2.5 bg-white border border-gray-300 rounded-lg text-sm text-gray-900 outline-none focus:border-green-500 focus:ring-2 focus:ring-green-500/20"
                        >
                          <option value="">Select Status</option>
                          {nextStatusOptions.map((status) => (
                            <option key={status} value={status}>{getComplaintStatusLabel(status)}</option>
                          ))}
                        </select>

                        {selectedStatus === 'RESOLVED' && (
                          <textarea
                            value={resolutionNotes}
                            onChange={(e) => setResolutionNotes(e.target.value)}
                            placeholder="Add optional notes/reasoning..."
                            rows={2}
                            className="w-full px-3 py-2 bg-white border border-gray-300 rounded-lg text-xs outline-none focus:border-green-500"
                          />
                        )}

                        <div className="flex gap-2">
                          <Button 
                            onClick={handleStatusUpdate} 
                            disabled={updateStatusMutation.isPending}
                            className="flex-1 flex items-center justify-center gap-1.5 bg-green-600 text-white hover:bg-green-700 text-xs py-2"
                          >
                            <Save className="w-3.5 h-3.5" />
                            {updateStatusMutation.isPending ? 'Saving...' : 'Save'}
                          </Button>
                          <Button 
                            variant="secondary" 
                            onClick={() => setEditingStatus(false)} 
                            className="flex items-center justify-center gap-1.5 text-xs py-2 border border-gray-300"
                          >
                            <X className="w-3.5 h-3.5" />
                            Cancel
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <Button
                        onClick={() => {
                          setEditingStatus(true);
                          setSelectedStatus('');
                        }}
                        variant="secondary"
                        className="w-full flex items-center justify-center gap-2 border border-gray-200 text-sm font-semibold hover:bg-gray-50"
                      >
                        <Edit className="w-4 h-4 text-gray-600" />
                        Change Status
                      </Button>
                    )}
                  </div>

                  {/* Assignee Management (SUPER_ADMIN only) */}
                  {isSuperAdmin && (
                    <div className="pt-2 border-t border-gray-100">
                      <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2 block">Assign Staff / Member</label>
                      {editingAssignee ? (
                        <div className="space-y-3 bg-gray-50 p-3.5 rounded-xl border border-gray-200">
                          <select
                            value={selectedAssignee}
                            onChange={(e) => setSelectedAssignee(e.target.value)}
                            aria-label="Select assignee"
                            className="w-full px-3.5 py-2.5 bg-white border border-gray-300 rounded-lg text-sm text-gray-900 outline-none focus:border-green-500 focus:ring-2 focus:ring-green-500/20"
                          >
                            <option value="">Select Team Member</option>
                            {members.map((member: any) => (
                              <option key={member.id} value={member.id}>
                                {member.name} ({member.role.replace('_', ' ')})
                              </option>
                            ))}
                          </select>

                          <div className="flex gap-2">
                            <Button 
                              onClick={handleAssignUpdate} 
                              disabled={assignMutation.isPending}
                              className="flex-1 flex items-center justify-center gap-1.5 bg-green-600 text-white hover:bg-green-700 text-xs py-2"
                            >
                              <UserCheck className="w-3.5 h-3.5" />
                              {assignMutation.isPending ? 'Assigning...' : 'Assign'}
                            </Button>
                            <Button 
                              variant="secondary" 
                              onClick={() => setEditingAssignee(false)} 
                              className="flex items-center justify-center gap-1.5 text-xs py-2 border border-gray-300"
                            >
                              <X className="w-3.5 h-3.5" />
                              Cancel
                            </Button>
                          </div>
                        </div>
                      ) : (
                        <Button
                          onClick={() => {
                            setEditingAssignee(true);
                            setSelectedAssignee(complaint.assignedToId || '');
                          }}
                          variant="secondary"
                          className="w-full flex items-center justify-center gap-2 border border-gray-200 text-sm font-semibold hover:bg-gray-50"
                        >
                          <UserCheck className="w-4 h-4 text-gray-600" />
                          {complaint.assignedTo ? 'Reassign Member' : 'Assign Member'}
                        </Button>
                      )}
                    </div>
                  )}

                  {/* Attachment Upload */}
                  <div className="pt-2 border-t border-gray-100">
                    <input
                      type="file"
                      onChange={handleFileUpload}
                      className="hidden"
                      id="file-upload"
                      accept="image/*,.pdf"
                    />
                    <label
                      htmlFor="file-upload"
                      className="w-full flex items-center justify-center gap-2 px-4 py-2.5 border border-gray-300 rounded-xl text-sm font-semibold text-gray-700 bg-white hover:bg-gray-50 cursor-pointer transition-colors"
                    >
                      <Upload className="w-4 h-4 text-gray-600" />
                      {uploadingFile ? 'Uploading File...' : 'Upload Attachment'}
                    </label>
                  </div>
                </div>
              </Card>
            )}

            {/* Status Timeline */}
            {complaint.statusHistory && complaint.statusHistory.length > 0 && (
              <Card className="p-4 sm:p-6 border-0 shadow-md bg-white">
                <h3 className="font-bold text-gray-900 mb-4 flex items-center gap-2 text-base">
                  <TrendingUp className="w-5 h-5 text-green-600 shrink-0" />
                  Audit Trail & History
                </h3>

                <div className="space-y-4 max-h-[260px] overflow-y-auto pr-1">
                  {complaint.statusHistory.map((change: StatusHistory, idx: number) => (
                    <div key={idx} className="flex gap-3">
                      <div className="flex flex-col items-center">
                        <div className="w-2.5 h-2.5 bg-green-500 rounded-full shrink-0" />
                        {idx < (complaint.statusHistory?.length || 0) - 1 && (
                          <div className="w-0.5 h-full bg-gray-200 my-1" />
                        )}
                      </div>
                      <div className="flex-1 pb-3">
                        <p className="font-semibold text-gray-900 text-xs">
                          {change.fromStatus} → {change.toStatus}
                        </p>
                        <p className="text-[11px] text-gray-500">
                          {isStudent ? (
                            `Updated on ${new Date(change.changedAt).toLocaleString()}`
                          ) : (
                            <>by <span className="text-gray-700 font-medium">
                              {change.changedByName ||
                                (typeof change.changedBy === 'string'
                                  ? change.changedBy
                                  : change.changedBy?.name) ||
                                'Admin'}
                            </span> • {new Date(change.changedAt).toLocaleString()}</>
                          )}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </Card>
            )}
          </div>
        </div>
      </div>

      {/* ✅ Image Preview Modal */}
      {previewImage && (
        <ImagePreviewModal
          src={previewImage.src}
          alt={previewImage.alt}
          title={previewImage.title}
          onClose={() => setPreviewImage(null)}
        />
      )}
    </div>
  );
}
