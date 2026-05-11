import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useCreateLesson, useUpdateLesson, type CourseLesson, type LessonContentType } from "@/hooks/useCourseLessons";

const formSchema = z.object({
  title: z.string().min(1, "Il titolo è obbligatorio"),
  description: z.string().optional(),
  content_type: z.enum(["video", "pdf", "testo"]),
  content_url: z.string().optional(),
  content_text: z.string().optional(),
  duration_minutes: z.coerce.number().min(1, "Durata minima 1 minuto"),
});

type FormData = z.infer<typeof formSchema>;

interface LessonFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  courseId: string;
  lesson?: CourseLesson | null;
}

const contentTypeOptions: { value: LessonContentType; label: string }[] = [
  { value: "video", label: "Video" },
  { value: "pdf", label: "PDF" },
  { value: "testo", label: "Testo" },
];

export function LessonFormDialog({
  open,
  onOpenChange,
  courseId,
  lesson,
}: LessonFormDialogProps) {
  const createLesson = useCreateLesson();
  const updateLesson = useUpdateLesson();
  const isEditing = !!lesson;

  const form = useForm<FormData>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      title: "",
      description: "",
      content_type: "video",
      content_url: "",
      content_text: "",
      duration_minutes: 5,
    },
  });

  const contentType = form.watch("content_type");

  useEffect(() => {
    if (lesson) {
      form.reset({
        title: lesson.title,
        description: lesson.description || "",
        content_type: lesson.content_type,
        content_url: lesson.content_url || "",
        content_text: lesson.content_text || "",
        duration_minutes: lesson.duration_minutes || 5,
      });
    } else {
      form.reset({
        title: "",
        description: "",
        content_type: "video",
        content_url: "",
        content_text: "",
        duration_minutes: 5,
      });
    }
  }, [lesson, form]);

  const onSubmit = async (data: FormData) => {
    try {
      const payload = {
        title: data.title,
        description: data.description,
        content_type: data.content_type,
        content_url: data.content_type !== "testo" ? data.content_url : undefined,
        content_text: data.content_type === "testo" ? data.content_text : undefined,
        duration_minutes: data.duration_minutes,
      };

      if (isEditing && lesson) {
        await updateLesson.mutateAsync({ id: lesson.id, data: payload });
      } else {
        await createLesson.mutateAsync({ ...payload, course_id: courseId });
      }
      onOpenChange(false);
      form.reset();
    } catch (error) {
      // Error handled in mutation
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {isEditing ? "Modifica Lezione" : "Nuova Lezione"}
          </DialogTitle>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="title"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Titolo</FormLabel>
                  <FormControl>
                    <Input placeholder="Titolo della lezione" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="description"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Descrizione</FormLabel>
                  <FormControl>
                    <Textarea
                      placeholder="Descrizione breve..."
                      rows={2}
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="grid grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="content_type"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Tipo contenuto</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {contentTypeOptions.map((option) => (
                          <SelectItem key={option.value} value={option.value}>
                            {option.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="duration_minutes"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Durata (minuti)</FormLabel>
                    <FormControl>
                      <Input type="number" min={1} {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            {contentType !== "testo" && (
              <FormField
                control={form.control}
                name="content_url"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      {contentType === "video" ? "URL Video (YouTube, Vimeo)" : "URL PDF"}
                    </FormLabel>
                    <FormControl>
                      <Input
                        placeholder={
                          contentType === "video"
                            ? "https://www.youtube.com/watch?v=..."
                            : "https://example.com/documento.pdf"
                        }
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            )}

            {contentType === "testo" && (
              <FormField
                control={form.control}
                name="content_text"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Contenuto testuale</FormLabel>
                    <FormControl>
                      <Textarea
                        placeholder="Inserisci il contenuto della lezione..."
                        rows={8}
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            )}

            <div className="flex justify-end gap-2 pt-4">
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
              >
                Annulla
              </Button>
              <Button
                type="submit"
                disabled={createLesson.isPending || updateLesson.isPending}
              >
                {isEditing ? "Salva" : "Aggiungi Lezione"}
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
