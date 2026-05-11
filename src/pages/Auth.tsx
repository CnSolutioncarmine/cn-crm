import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { z } from "zod";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { Loader2, Lock, Mail, ExternalLink, User } from "lucide-react";
import logoImage from "@/assets/logo-cn-solution.png";

const loginSchema = z.object({
  identifier: z.string().min(1, "Inserisci email o codice cliente"),
  password: z.string().min(6, "Password deve avere almeno 6 caratteri"),
});

type LoginForm = z.infer<typeof loginSchema>;

export default function Auth() {
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const { toast } = useToast();

  const form = useForm<LoginForm>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      identifier: "",
      password: "",
    },
  });

  useEffect(() => {
    // Single responsibility: if a session already exists, leave the auth
    // page and let `Index` decide where to land (customer / tecnico /
    // commerciale / dashboard). All routing logic lives in `Index.tsx`
    // and `RoleProtectedRoute` to avoid race conditions between multiple
    // sources of truth.
    const goHomeIfLoggedIn = (session: { user?: unknown } | null) => {
      if (session?.user) navigate("/", { replace: true });
    };

    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (_event, session) => goHomeIfLoggedIn(session)
    );

    supabase.auth.getSession().then(({ data: { session } }) => {
      goHomeIfLoggedIn(session);
    });

    return () => subscription.unsubscribe();
  }, [navigate]);

  const onSubmit = async (data: LoginForm) => {
    setLoading(true);
    
    const id = data.identifier.trim();
    const finalEmail = id.includes("@") ? id : `${id.toLowerCase()}@portal.cnsolution.it`;

    const { error } = await supabase.auth.signInWithPassword({
      email: finalEmail,
      password: data.password,
    });

    if (error) {
      let message = "Errore durante il login";
      if (error.message.includes("Invalid login credentials")) {
        message = "Credenziali non valide";
      } else if (error.message.includes("Email not confirmed")) {
        message = "Email non confermata";
      }
      toast({
        title: "Errore",
        description: message,
        variant: "destructive",
      });
    } else {
      toast({
        title: "Benvenuto!",
        description: "Login effettuato con successo",
      });
    }
    
    setLoading(false);
  };

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <div className="mx-auto mb-4">
            <img
              src={logoImage}
              alt="CN Solution"
              className="h-24 w-auto mx-auto"
            />
          </div>
          <CardDescription>
            Accedi per gestire clienti e preventivi
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="identifier">Email o Codice Cliente</Label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                  id="identifier"
                  type="text"
                  placeholder="email@esempio.com o CLI-00001"
                  className="pl-10"
                  {...form.register("identifier")}
                />
              </div>
              {form.formState.errors.identifier && (
                <p className="text-sm text-destructive">{form.formState.errors.identifier.message}</p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="password">Password</Label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                  id="password"
                  type="password"
                  placeholder="••••••••"
                  className="pl-10"
                  {...form.register("password")}
                />
              </div>
              {form.formState.errors.password && (
                <p className="text-sm text-destructive">{form.formState.errors.password.message}</p>
              )}
            </div>

            <Button type="submit" className="w-full" disabled={loading}>
              {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Accedi
            </Button>
          </form>

          <div className="mt-6 space-y-3">
            <p className="text-center text-sm text-muted-foreground">
              Solo gli amministratori possono creare nuovi account
            </p>
            
            <div className="relative">
              <div className="absolute inset-0 flex items-center">
                <span className="w-full border-t" />
              </div>
              <div className="relative flex justify-center text-xs uppercase">
                <span className="bg-card px-2 text-muted-foreground">oppure</span>
              </div>
            </div>
            
            <div className="flex flex-col gap-2">
              <a 
                href="/cliente"
                className="flex items-center justify-center gap-2 w-full py-2 px-4 text-sm border rounded-md hover:bg-accent transition-colors"
              >
                <User className="h-4 w-4" />
                Accedi come Cliente
              </a>
              
              <a 
                href="https://office-supply-connect.lovable.app" 
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-center gap-2 w-full py-2 text-sm text-muted-foreground hover:text-primary hover:underline"
              >
                <ExternalLink className="h-4 w-4" />
                Vai all'e-commerce
              </a>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
