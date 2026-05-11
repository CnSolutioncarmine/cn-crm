import { useState } from "react";
import { AnnouncementsManagement } from "@/components/announcements/AnnouncementsManagement";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { 
  Megaphone, 
  Mail, 
  Users, 
  Zap, 
  BarChart3,
  Plus,
  Send,
  Target,
  TrendingUp
} from "lucide-react";
import { useMarketingStats } from "@/hooks/useMarketing";
import { CampaignsList } from "@/components/marketing/CampaignsList";
import { EmailTemplatesList } from "@/components/marketing/EmailTemplatesList";
import { ContactSegmentsList } from "@/components/marketing/ContactSegmentsList";
import { AutomationsList } from "@/components/marketing/AutomationsList";
import { NewsletterSubscribersList } from "@/components/marketing/NewsletterSubscribersList";
import { CampaignDialog } from "@/components/marketing/CampaignDialog";
import { EmailTemplateDialog } from "@/components/marketing/EmailTemplateDialog";
import { SegmentDialog } from "@/components/marketing/SegmentDialog";
import { AutomationDialog } from "@/components/marketing/AutomationDialog";
import { SubscriberDialog } from "@/components/marketing/SubscriberDialog";

export default function Marketing() {
  const [activeTab, setActiveTab] = useState("campaigns");
  const [campaignDialogOpen, setCampaignDialogOpen] = useState(false);
  const [templateDialogOpen, setTemplateDialogOpen] = useState(false);
  const [segmentDialogOpen, setSegmentDialogOpen] = useState(false);
  const [automationDialogOpen, setAutomationDialogOpen] = useState(false);
  const [subscriberDialogOpen, setSubscriberDialogOpen] = useState(false);
  
  const { data: stats, isLoading: statsLoading } = useMarketingStats();

  const statCards = [
    {
      title: "Campagne Attive",
      value: stats?.activeCampaigns || 0,
      total: stats?.totalCampaigns || 0,
      icon: Megaphone,
      color: "text-blue-500",
      bgColor: "bg-blue-500/10",
    },
    {
      title: "Iscritti Newsletter",
      value: stats?.totalSubscribers || 0,
      icon: Users,
      color: "text-green-500",
      bgColor: "bg-green-500/10",
    },
    {
      title: "Email Inviate",
      value: stats?.totalEmailsSent || 0,
      icon: Send,
      color: "text-purple-500",
      bgColor: "bg-purple-500/10",
    },
    {
      title: "Tasso Apertura",
      value: `${stats?.openRate || 0}%`,
      icon: TrendingUp,
      color: "text-orange-500",
      bgColor: "bg-orange-500/10",
    },
  ];

  const getAddButton = () => {
    switch (activeTab) {
      case "campaigns":
        return (
          <Button onClick={() => setCampaignDialogOpen(true)}>
            <Plus className="h-4 w-4 mr-2" />
            Nuova Campagna
          </Button>
        );
      case "templates":
        return (
          <Button onClick={() => setTemplateDialogOpen(true)}>
            <Plus className="h-4 w-4 mr-2" />
            Nuovo Template
          </Button>
        );
      case "segments":
        return (
          <Button onClick={() => setSegmentDialogOpen(true)}>
            <Plus className="h-4 w-4 mr-2" />
            Nuovo Segmento
          </Button>
        );
      case "automations":
        return (
          <Button onClick={() => setAutomationDialogOpen(true)}>
            <Plus className="h-4 w-4 mr-2" />
            Nuova Automazione
          </Button>
        );
      case "subscribers":
        return (
          <Button onClick={() => setSubscriberDialogOpen(true)}>
            <Plus className="h-4 w-4 mr-2" />
            Aggiungi Iscritto
          </Button>
        );
      default:
        return null;
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Marketing</h1>
          <p className="text-muted-foreground text-sm">
            Gestisci campagne, email marketing e automazioni
          </p>
        </div>
        {getAddButton()}
      </div>

      {/* Stats Cards */}
      <div className="grid gap-3 grid-cols-2 lg:grid-cols-4">
        {statCards.map((stat) => (
          <Card key={stat.title}>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">{stat.title}</CardTitle>
              <div className={`p-2 rounded-full ${stat.bgColor}`}>
                <stat.icon className={`h-4 w-4 ${stat.color}`} />
              </div>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stat.value}</div>
              {stat.total !== undefined && (
                <p className="text-xs text-muted-foreground">
                  su {stat.total} totali
                </p>
              )}
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Main Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
        <TabsList className="flex w-full overflow-x-auto h-auto gap-1 p-1">
          <TabsTrigger value="campaigns" className="flex items-center gap-2">
            <Megaphone className="h-4 w-4" />
            <span className="hidden sm:inline">Campagne</span>
          </TabsTrigger>
          <TabsTrigger value="templates" className="flex items-center gap-2">
            <Mail className="h-4 w-4" />
            <span className="hidden sm:inline">Template</span>
          </TabsTrigger>
          <TabsTrigger value="segments" className="flex items-center gap-2">
            <Target className="h-4 w-4" />
            <span className="hidden sm:inline">Segmenti</span>
          </TabsTrigger>
          <TabsTrigger value="automations" className="flex items-center gap-2">
            <Zap className="h-4 w-4" />
            <span className="hidden sm:inline">Automazioni</span>
          </TabsTrigger>
          <TabsTrigger value="subscribers" className="flex items-center gap-2">
            <Users className="h-4 w-4" />
            <span className="hidden sm:inline">Iscritti</span>
          </TabsTrigger>
          <TabsTrigger value="announcements" className="flex items-center gap-2">
            <BarChart3 className="h-4 w-4" />
            <span className="hidden sm:inline">Bacheca</span>
          </TabsTrigger>
        </TabsList>

        <TabsContent value="campaigns">
          <CampaignsList onEdit={() => setCampaignDialogOpen(true)} />
        </TabsContent>

        <TabsContent value="templates">
          <EmailTemplatesList onEdit={() => setTemplateDialogOpen(true)} />
        </TabsContent>

        <TabsContent value="segments">
          <ContactSegmentsList onEdit={() => setSegmentDialogOpen(true)} />
        </TabsContent>

        <TabsContent value="automations">
          <AutomationsList onEdit={() => setAutomationDialogOpen(true)} />
        </TabsContent>

        <TabsContent value="subscribers">
          <NewsletterSubscribersList onEdit={() => setSubscriberDialogOpen(true)} />
        </TabsContent>

        <TabsContent value="announcements">
          <AnnouncementsManagement />
        </TabsContent>
      </Tabs>

      {/* Dialogs */}
      <CampaignDialog 
        open={campaignDialogOpen} 
        onOpenChange={setCampaignDialogOpen} 
      />
      <EmailTemplateDialog 
        open={templateDialogOpen} 
        onOpenChange={setTemplateDialogOpen} 
      />
      <SegmentDialog 
        open={segmentDialogOpen} 
        onOpenChange={setSegmentDialogOpen} 
      />
      <AutomationDialog 
        open={automationDialogOpen} 
        onOpenChange={setAutomationDialogOpen} 
      />
      <SubscriberDialog 
        open={subscriberDialogOpen} 
        onOpenChange={setSubscriberDialogOpen} 
      />
    </div>
  );
}
