# Stage 1: Build & Publish
FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src

# Copy csproj và restore các package NuGet
COPY ["ShopAPI.csproj", "./"]
RUN dotnet restore "ShopAPI.csproj"

# Copy toàn bộ mã nguồn backend và publish bản Release
COPY . .
RUN dotnet publish "ShopAPI.csproj" -c Release -o /app/publish /p:UseAppHost=false

# Stage 2: Runtime
FROM mcr.microsoft.com/dotnet/aspnet:10.0 AS final
WORKDIR /app

ENV ASPNETCORE_URLS=http://+:8080
EXPOSE 8080

COPY --from=build /app/publish .

ENTRYPOINT ["dotnet", "ShopAPI.dll"]
