import { passToGateway } from "@/lib/gateway";

export const POST = (request: Request) => passToGateway(request, "/demo/check");
