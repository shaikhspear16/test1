import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/hooks/use-auth";
import { useUpload } from "@/hooks/use-upload";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { Loader2, Plus, Trash2, X, Upload, LogOut, Shield, UserPlus, Users } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { Event } from "@shared/schema";
import { SortableEventList } from "@/components/SortableEventList";

interface AllowlistEntry {
  id: number;
  email: string;
  createdAt: string;
}

export default function Admin() {
  const { user, isLoading: authLoading, isAuthenticated, login, logout } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [newAdminEmail, setNewAdminEmail] = useState("");
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<Event | null>(null);
  const [formData, setFormData] = useState({
    title: "",
    description: "",
    registrationLink: "",
    registrationLinkText: "Register Now",
  });
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [uploadedObjectPath, setUploadedObjectPath] = useState<string | null>(null);
  const { uploadFile, isUploading } = useUpload();

  const { data: adminCheck, isLoading: adminCheckLoading, error: adminError } = useQuery({
    queryKey: ["/api/admin/check"],
    queryFn: async () => {
      const res = await fetch("/api/admin/check", { credentials: "include" });
      if (!res.ok) {
        throw new Error(`${res.status}: ${await res.text()}`);
      }
      return res.json();
    },
    enabled: isAuthenticated,
    retry: false,
  });

  const { data: events, isLoading: eventsLoading } = useQuery({
    queryKey: ["/api/events"],
    queryFn: async () => {
      const res = await fetch("/api/events");
      if (!res.ok) throw new Error("Failed to fetch events");
      return res.json() as Promise<Event[]>;
    },
    enabled: !!adminCheck?.isAdmin,
  });

  const { data: allowlist, isLoading: allowlistLoading } = useQuery({
    queryKey: ["/api/admin/allowlist"],
    queryFn: async () => {
      const res = await fetch("/api/admin/allowlist", { credentials: "include" });
      if (!res.ok) throw new Error(`${res.status}: ${await res.text()}`);
      return res.json() as Promise<AllowlistEntry[]>;
    },
    enabled: !!adminCheck?.isAdmin,
  });

  const addAdminMutation = useMutation({
    mutationFn: async (email: string) => {
      const res = await fetch("/api/admin/allowlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
        credentials: "include",
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({ message: "Failed to add admin" }));
        throw new Error(err.message);
      }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/allowlist"] });
      setNewAdminEmail("");
      toast({ title: "Admin added successfully" });
    },
    onError: (error: Error) => {
      toast({ title: "Failed to add admin", description: error.message, variant: "destructive" });
    },
  });

  const removeAdminMutation = useMutation({
    mutationFn: async (id: number) => {
      const res = await fetch(`/api/admin/allowlist/${id}`, {
        method: "DELETE",
        credentials: "include",
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({ message: "Failed to remove admin" }));
        throw new Error(err.message);
      }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/allowlist"] });
      toast({ title: "Admin removed" });
    },
    onError: (error: Error) => {
      toast({ title: "Failed to remove admin", description: error.message, variant: "destructive" });
    },
  });

  const createMutation = useMutation({
    mutationFn: async (data: Record<string, any>) => {
      const res = await fetch("/api/admin/events", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
        credentials: "include",
      });
      if (!res.ok) throw new Error(`${res.status}: ${await res.text()}`);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/events"] });
      toast({ title: "Event created successfully" });
      resetForm();
    },
    onError: (error: Error) => {
      toast({ title: "Failed to create event", description: error.message, variant: "destructive" });
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: number; data: Record<string, any> }) => {
      const res = await fetch(`/api/admin/events/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
        credentials: "include",
      });
      if (!res.ok) throw new Error(`${res.status}: ${await res.text()}`);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/events"] });
      toast({ title: "Event updated successfully" });
      resetForm();
    },
    onError: (error: Error) => {
      toast({ title: "Failed to update event", description: error.message, variant: "destructive" });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      const res = await fetch(`/api/admin/events/${id}`, {
        method: "DELETE",
        credentials: "include",
      });
      if (!res.ok) throw new Error(`${res.status}: ${await res.text()}`);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/events"] });
      toast({ title: "Event deleted successfully" });
    },
    onError: (error: Error) => {
      toast({ title: "Failed to delete event", description: error.message, variant: "destructive" });
    },
  });

  const reorderMutation = useMutation({
    mutationFn: async (orderedIds: number[]) => {
      const res = await fetch("/api/admin/events/reorder", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderedIds }),
        credentials: "include",
      });
      if (!res.ok) throw new Error(`${res.status}: ${await res.text()}`);
      return res.json();
    },
    onError: (error: Error) => {
      toast({ title: "Failed to reorder events", description: error.message, variant: "destructive" });
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["/api/events"] }),
  });

  const handleReorder = async (reordered: Event[]) => {
    await queryClient.cancelQueries({ queryKey: ["/api/events"] });
    // Show the new order immediately; a failed save refetches the real one.
    queryClient.setQueryData(["/api/events"], reordered);
    reorderMutation.mutate(reordered.map((e) => e.id));
  };

  const resetForm = () => {
    setIsDialogOpen(false);
    setEditingEvent(null);
    setFormData({ title: "", description: "", registrationLink: "", registrationLinkText: "Register Now" });
    setImageFile(null);
    setImagePreview(null);
    setUploadedObjectPath(null);
  };

  const openCreateDialog = () => {
    resetForm();
    setIsDialogOpen(true);
  };

  const openEditDialog = (event: Event) => {
    resetForm();
    setEditingEvent(event);
    setFormData({
      title: event.title || "",
      description: event.description || "",
      registrationLink: event.registrationLink || "",
      registrationLinkText: event.registrationLinkText || "Register Now",
    });
    setImagePreview(event.imageUrl);
    setIsDialogOpen(true);
  };

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setImageFile(file);
      setUploadedObjectPath(null);
      const reader = new FileReader();
      reader.onloadend = () => {
        setImagePreview(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
    e.target.value = "";
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    let imageUrl = uploadedObjectPath || editingEvent?.imageUrl;

    if (imageFile && !uploadedObjectPath) {
      const result = await uploadFile(imageFile);
      if (!result) {
        toast({ title: "Failed to upload image", variant: "destructive" });
        return;
      }
      imageUrl = result.objectPath;
      setUploadedObjectPath(result.objectPath);
    }

    if (!imageUrl && !editingEvent) {
      toast({ title: "Image is required", variant: "destructive" });
      return;
    }

    // Send every field, including blanks, so an edit can clear a value.
    const data: Record<string, any> = { ...formData };

    if (editingEvent) {
      if (imageUrl && imageUrl !== editingEvent.imageUrl) {
        data.imageUrl = imageUrl;
      }
      updateMutation.mutate({ id: editingEvent.id, data });
    } else {
      data.imageUrl = imageUrl;
      createMutation.mutate(data);
    }
  };

  if (authLoading) {
    return (
      <div className="min-h-screen flex flex-col">
        <Navbar />
        <main className="flex-grow flex items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </main>
        <Footer />
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen flex flex-col">
        <Navbar />
        <main className="flex-grow flex items-center justify-center bg-secondary/30">
          <Card className="max-w-md w-full mx-4">
            <CardHeader className="text-center">
              <Shield className="h-16 w-16 mx-auto text-primary mb-4" />
              <CardTitle className="text-2xl">Admin Login</CardTitle>
            </CardHeader>
            <CardContent className="text-center">
              <p className="text-muted-foreground mb-6">
                Sign in with your account to access the admin panel. You can use your Google account.
              </p>
              <Button
                data-testid="button-login"
                className="w-full rounded-full bg-primary"
                onClick={login}
              >
                Log In
              </Button>
            </CardContent>
          </Card>
        </main>
        <Footer />
      </div>
    );
  }

  if (adminCheckLoading) {
    return (
      <div className="min-h-screen flex flex-col">
        <Navbar />
        <main className="flex-grow flex items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </main>
        <Footer />
      </div>
    );
  }

  if (adminError) {
    return (
      <div className="min-h-screen flex flex-col">
        <Navbar />
        <main className="flex-grow flex items-center justify-center bg-secondary/30">
          <Card className="max-w-md w-full mx-4">
            <CardHeader className="text-center">
              <X className="h-16 w-16 mx-auto text-destructive mb-4" />
              <CardTitle className="text-2xl">Access Denied</CardTitle>
            </CardHeader>
            <CardContent className="text-center">
              <p className="text-muted-foreground mb-4">
                Only authorized accounts can access the admin panel.
              </p>
              <p className="text-sm text-muted-foreground mb-6">
                Signed in as: {user?.email}
              </p>
              <Button
                variant="outline"
                className="w-full rounded-full"
                onClick={() => logout()}
              >
                <LogOut className="mr-2 h-4 w-4" /> Sign Out
              </Button>
            </CardContent>
          </Card>
        </main>
        <Footer />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      <main className="flex-grow bg-secondary/30 py-12">
        <div className="max-w-7xl mx-auto container px-4">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-8">
            <div>
              <h1 className="text-3xl font-bold">Admin Panel</h1>
              <p className="text-muted-foreground">Signed in as {user?.email}</p>
            </div>
            <Button
              data-testid="button-logout"
              variant="outline"
              className="rounded-full"
              onClick={() => logout()}
            >
              <LogOut className="mr-2 h-4 w-4" /> Sign Out
            </Button>
          </div>

          <div className="mb-6">
              <div className="flex justify-end mb-6">
                <Button data-testid="button-add-event" onClick={openCreateDialog} className="w-full sm:w-auto min-h-11 rounded-full bg-primary">
                  <Plus className="mr-2 h-4 w-4" /> Add Event
                </Button>
              </div>

              {eventsLoading ? (
                <div className="flex justify-center py-12">
                  <Loader2 className="h-8 w-8 animate-spin text-primary" />
                </div>
              ) : events && events.length > 0 ? (
                <SortableEventList
                  events={events}
                  onReorder={handleReorder}
                  reorderDisabled={reorderMutation.isPending}
                  onEdit={openEditDialog}
                  onDelete={(id) => {
                    if (confirm("Are you sure you want to delete this event?")) {
                      deleteMutation.mutate(id);
                    }
                  }}
                  deleteDisabled={deleteMutation.isPending}
                />
              ) : (
                <Card className="p-12 text-center">
                  <p className="text-muted-foreground mb-4">No events yet. Create your first event!</p>
                  <Button onClick={openCreateDialog} className="rounded-full bg-primary">
                    <Plus className="mr-2 h-4 w-4" /> Add Event
                  </Button>
                </Card>
              )}
          </div>

          <div className="mt-12">
            <div className="flex items-center gap-2 mb-4">
              <Users className="h-5 w-5 text-primary" />
              <h2 className="text-xl font-bold">Admin Access</h2>
            </div>
            <Card>
              <CardContent className="p-6">
                <p className="text-sm text-muted-foreground mb-4">
                  Only emails on this list can access the admin panel. Admins sign in with the Google account matching their listed email.
                </p>
                <form
                  className="flex flex-col sm:flex-row gap-2 mb-6"
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (newAdminEmail.trim()) {
                      addAdminMutation.mutate(newAdminEmail.trim());
                    }
                  }}
                >
                  <Input
                    data-testid="input-new-admin-email"
                    type="email"
                    className="h-11 sm:h-9"
                    placeholder="admin@example.com"
                    value={newAdminEmail}
                    onChange={(e) => setNewAdminEmail(e.target.value)}
                    required
                  />
                  <Button
                    data-testid="button-add-admin"
                    type="submit"
                    className="min-h-11 sm:min-h-9 rounded-full bg-primary shrink-0"
                    disabled={addAdminMutation.isPending}
                  >
                    {addAdminMutation.isPending ? (
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    ) : (
                      <UserPlus className="mr-2 h-4 w-4" />
                    )}
                    Add Admin
                  </Button>
                </form>
                {allowlistLoading ? (
                  <div className="flex justify-center py-6">
                    <Loader2 className="h-6 w-6 animate-spin text-primary" />
                  </div>
                ) : (
                  <div className="space-y-2">
                    {allowlist?.map((entry) => (
                      <div
                        key={entry.id}
                        className="flex items-center justify-between border border-border/60 rounded-lg px-4 py-2.5"
                        data-testid={`allowlist-entry-${entry.id}`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="text-sm font-medium truncate">{entry.email}</span>
                          {entry.email === user?.email && (
                            <span className="text-xs text-primary bg-primary/10 rounded-full px-2 py-0.5 shrink-0">You</span>
                          )}
                        </div>
                        <Button
                          data-testid={`button-remove-admin-${entry.id}`}
                          variant="ghost"
                          size="sm"
                          aria-label={`Remove ${entry.email}`}
                          className="min-h-11 min-w-11 sm:min-h-8 sm:min-w-8 text-destructive hover:text-destructive shrink-0"
                          disabled={
                            entry.email === user?.email ||
                            (allowlist?.length ?? 0) <= 1 ||
                            removeAdminMutation.isPending
                          }
                          onClick={() => {
                            if (confirm(`Remove ${entry.email} from admin access?`)) {
                              removeAdminMutation.mutate(entry.id);
                            }
                          }}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      </main>

      <Dialog open={isDialogOpen} onOpenChange={(open) => (open ? setIsDialogOpen(true) : resetForm())}>
        <DialogContent className="w-[calc(100%-1.5rem)] max-w-lg max-h-[90dvh] overflow-y-auto rounded-lg p-4 sm:p-6">
          <DialogHeader>
            <DialogTitle>{editingEvent ? "Edit Event" : "Add New Event"}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <Label htmlFor="image">Event Image {!editingEvent && <span className="text-destructive">*</span>}</Label>
              <div className="mt-2">
                {imagePreview && (
                  <img
                    src={imagePreview}
                    alt="Flyer preview"
                    className="w-full h-48 object-contain bg-muted rounded-lg mb-2"
                    width={400}
                    height={192}
                  />
                )}
                <div className="flex gap-2">
                  <label
                    className={`flex flex-1 items-center justify-center gap-2 border-2 border-dashed rounded-lg cursor-pointer hover:bg-muted/50 transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring ${imagePreview ? "h-11" : "h-48 flex-col"}`}
                  >
                    <Upload className={`text-muted-foreground ${imagePreview ? "h-4 w-4" : "h-8 w-8"}`} />
                    <span className="text-sm text-muted-foreground">
                      {imagePreview ? "Replace image" : "Click to upload image"}
                    </span>
                    <input
                      data-testid="input-event-image"
                      id="image"
                      type="file"
                      accept="image/*"
                      onChange={handleImageChange}
                      className="sr-only"
                    />
                  </label>
                  {imageFile && (
                    <Button
                      type="button"
                      variant="outline"
                      className="min-h-11"
                      onClick={() => {
                        setImageFile(null);
                        setUploadedObjectPath(null);
                        setImagePreview(editingEvent?.imageUrl || null);
                      }}
                    >
                      <X className="mr-1 h-4 w-4" /> Undo
                    </Button>
                  )}
                </div>
                {imageFile && (
                  <p className="text-xs text-muted-foreground mt-1">{imageFile.name}</p>
                )}
              </div>
            </div>

            <div>
              <Label htmlFor="title">Title (optional)</Label>
              <Input
                data-testid="input-event-title"
                id="title"
                value={formData.title}
                onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                placeholder="Event title"
                className="mt-1"
              />
            </div>

            <div>
              <Label htmlFor="description">Description (optional)</Label>
              <Textarea
                data-testid="input-event-description"
                id="description"
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                placeholder="Event description"
                className="mt-1"
                rows={3}
              />
            </div>

            <div>
              <Label htmlFor="registrationLink">Registration Link (optional)</Label>
              <Input
                data-testid="input-event-registration-link"
                id="registrationLink"
                value={formData.registrationLink}
                onChange={(e) => setFormData({ ...formData, registrationLink: e.target.value })}
                placeholder="https://..."
                className="mt-1"
              />
            </div>

            {formData.registrationLink && (
              <div>
                <Label htmlFor="registrationLinkText">Button Text</Label>
                <Input
                  data-testid="input-event-link-text"
                  id="registrationLinkText"
                  value={formData.registrationLinkText}
                  onChange={(e) => setFormData({ ...formData, registrationLinkText: e.target.value })}
                  placeholder="Register Now"
                  className="mt-1"
                />
              </div>
            )}

            <div className="flex gap-3 pt-4">
              <Button
                data-testid="button-cancel"
                type="button"
                variant="outline"
                onClick={resetForm}
                className="flex-1 min-h-11"
              >
                Cancel
              </Button>
              <Button
                data-testid="button-submit-event"
                type="submit"
                className="flex-1 min-h-11 bg-primary"
                disabled={createMutation.isPending || updateMutation.isPending || isUploading}
              >
                {(createMutation.isPending || updateMutation.isPending || isUploading) && (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                )}
                {editingEvent ? "Update Event" : "Create Event"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <Footer />
    </div>
  );
}
