"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  ShoppingCart,
  ChefHat,
  Users,
  Clock,
  CheckCircle,
  AlertCircle,
  DollarSign,
} from "lucide-react";

type User = {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  isActive: boolean;
};

export default function DashboardPage() {
  const [user, setUser] = useState<User | null>(null);
  const router = useRouter();

  useEffect(() => {
    // Check if user is logged in
    const token = localStorage.getItem("accessToken");
    const userData = localStorage.getItem("user");

    if (!token || !userData) {
      router.push("/auth/login");
      return;
    }

    setUser(JSON.parse(userData));
  }, [router]);

  if (!user) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  // Mock data - in a real app, this would come from API
  const stats = [
    {
      title: "Pedidos Hoje",
      value: "24",
      description: "+12% em relação a ontem",
      icon: ShoppingCart,
      color: "text-blue-600",
    },
    {
      title: "Cozinheiros Ativos",
      value: "8",
      description: "3 disponíveis agora",
      icon: ChefHat,
      color: "text-green-600",
    },
    {
      title: "Clientes Ativos",
      value: "156",
      description: "+8 novos esta semana",
      icon: Users,
      color: "text-purple-600",
    },
    {
      title: "Receita Total",
      value: "R$ 2.847",
      description: "+23% este mês",
      icon: DollarSign,
      color: "text-green-600",
    },
  ];

  const recentOrders = [
    {
      id: "#001",
      customer: "João Silva",
      chef: "Maria Santos",
      status: "Preparando",
      time: "15 min",
    },
    {
      id: "#002",
      customer: "Ana Costa",
      chef: "Pedro Lima",
      status: "Pronto",
      time: "5 min",
    },
    {
      id: "#003",
      customer: "Carlos Oliveira",
      chef: "Sofia Alves",
      status: "Entregue",
      time: "Entregue",
    },
  ];

  const getStatusIcon = (status: string) => {
    switch (status) {
      case "Preparando":
        return <Clock className="h-4 w-4 text-yellow-600" />;
      case "Pronto":
        return <CheckCircle className="h-4 w-4 text-green-600" />;
      case "Entregue":
        return <CheckCircle className="h-4 w-4 text-blue-600" />;
      default:
        return <AlertCircle className="h-4 w-4 text-gray-600" />;
    }
  };

  return (
    <div className="space-y-6">
      {/* Welcome section */}
      <div>
        <h1 className="text-3xl font-bold tracking-tight">
          Bem-vindo de volta, {user.firstName}!
        </h1>
        <p className="text-muted-foreground">
          Aqui está um resumo do que está acontecendo hoje.
        </p>
      </div>

      {/* Stats grid */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {stats.map((stat) => (
          <Card key={stat.title}>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">
                {stat.title}
              </CardTitle>
              <stat.icon className={`h-4 w-4 ${stat.color}`} />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stat.value}</div>
              <p className="text-xs text-muted-foreground">
                {stat.description}
              </p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Recent orders */}
      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Pedidos Recentes</CardTitle>
            <CardDescription>Últimos pedidos do sistema</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {recentOrders.map((order) => (
                <div key={order.id} className="flex items-center space-x-4">
                  <div className="flex-1 space-y-1">
                    <p className="text-sm font-medium leading-none">
                      {order.id} - {order.customer}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      Cozinheiro: {order.chef}
                    </p>
                  </div>
                  <div className="flex items-center space-x-2">
                    {getStatusIcon(order.status)}
                    <span className="text-sm">{order.status}</span>
                  </div>
                  <div className="text-sm text-muted-foreground">
                    {order.time}
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Atividade Recente</CardTitle>
            <CardDescription>Últimas atividades do sistema</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div className="flex items-center space-x-4">
                <div className="w-2 h-2 bg-green-500 rounded-full"></div>
                <div className="flex-1">
                  <p className="text-sm font-medium">
                    Novo cozinheiro cadastrado
                  </p>
                  <p className="text-xs text-muted-foreground">Há 2 horas</p>
                </div>
              </div>
              <div className="flex items-center space-x-4">
                <div className="w-2 h-2 bg-blue-500 rounded-full"></div>
                <div className="flex-1">
                  <p className="text-sm font-medium">
                    Pedido #001 foi entregue
                  </p>
                  <p className="text-xs text-muted-foreground">Há 1 hora</p>
                </div>
              </div>
              <div className="flex items-center space-x-4">
                <div className="w-2 h-2 bg-yellow-500 rounded-full"></div>
                <div className="flex-1">
                  <p className="text-sm font-medium">Novo cliente registrado</p>
                  <p className="text-xs text-muted-foreground">Há 30 minutos</p>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
