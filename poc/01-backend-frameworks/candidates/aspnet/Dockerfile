# Build context: poc/01-backend-frameworks
FROM mcr.microsoft.com/dotnet/sdk:11.0.100 AS build
WORKDIR /src
COPY candidates/aspnet/aspnet.csproj ./
RUN dotnet restore
COPY candidates/aspnet/Program.cs ./
RUN dotnet publish -c Release --no-restore -o /out \
 && echo "{\"deps\": $(dotnet list package --include-transitive | grep -c '^\s*>'), \"install_kb\": $(du -sk --exclude='aspnet*' /out | cut -f1)}" > /meta.json

FROM mcr.microsoft.com/dotnet/aspnet:11.0.0
WORKDIR /app
COPY --from=build /out ./
COPY --from=build /meta.json /meta.json
COPY shared/about.json ./
CMD ["dotnet", "aspnet.dll"]
