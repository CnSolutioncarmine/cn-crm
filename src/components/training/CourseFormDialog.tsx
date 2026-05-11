import { useState, useEffect } from "react";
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
import { useCreateCourse, useUpdateCourse, type TrainingCourse, type CourseCategory } from "@/hooks/useTrainingCourses";

const formSchema = z.object({
  title: z.string().min(1, "Il titolo è obbligatorio"),
  description: z.string().optional(),
  category: z.enum(["sicurezza", "tecnica", "commerciale", "soft_skills", "onboarding", "altro"]),
  visibility_type: z.enum(["all", "roles", "employees"]),
});

type FormData = z.infer<typeof formSchema>;

interface CourseFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  course?: TrainingCourse | null;
}

const categoryOptions: { value: CourseCategory; label: string }[] = [
  { value: "sicurezza", label: "Sicurezza" },
  { value: "tecnica", label: "Tecnica" },
  { value: "commerciale", label: "Commerciale" },
  { value: "soft_skills", label: "Soft Skills" },
  { value: "onboarding", label: "Onboarding" },
  { value: "altro", label: "Altro" },
];

const visibilityOptions = [
  { value: "all", label: "Tutti i dipendenti" },
  { value: "roles", label: "Per ruolo" },
  { value: "employees", label: "Dipendenti specifici" },
];

export function CourseFormDialog({
  open,
  onOpenChange,
  course,
}: CourseFormDialogProps) {
  const createCourse = useCreateCourse();
  const updateCourse = useUpdateCourse();
  const isEditing = !!course;

  const form = useForm<FormData>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      title: "",
      description: "",
      category: "altro",
      visibility_type: "all",
    },
  });

  useEffect(() => {
    if (course) {
      form.reset({
        title: course.title,
        description: course.description || "",
        category: course.category,
        visibility_type: course.visibility_type as "all" | "roles" | "employees",
      });
    } else {
      form.reset({
        title: "",
        description: "",
        category: "altro",
        visibility_type: "all",
      });
    }
  }, [course, form]);

  const onSubmit = async (data: FormData) => {
    try {
      if (isEditing && course) {
        await updateCourse.mutateAsync({ id: course.id, data });
      } else {
        await createCourse.mutateAsync({
          title: data.title,
          description: data.description,
          category: data.category,
          visibility_type: data.visibility_type,
        });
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
            {isEditing ? "Modifica Corso" : "Nuovo Corso"}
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
                    <Input placeholder="Titolo del corso" {...field} />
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
                      placeholder="Descrizione del corso..."
                      rows={4}
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="category"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Categoria</FormLabel>
                  <Select onValueChange={field.onChange} value={field.value}>
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Seleziona categoria" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {categoryOptions.map((option) => (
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
              name="visibility_type"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Visibilità</FormLabel>
                  <Select onValueChange={field.onChange} value={field.value}>
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Seleziona visibilità" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {visibilityOptions.map((option) => (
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
                disabled={createCourse.isPending || updateCourse.isPending}
              >
                {isEditing ? "Salva" : "Crea Corso"}
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
