export interface HealthResponse {
  status: string;
  timestamp: string;
}

export interface Product {
  id: string;
  name: string;
  price: number;
  currency: string;
}
