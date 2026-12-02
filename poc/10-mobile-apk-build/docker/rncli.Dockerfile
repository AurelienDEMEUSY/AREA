# Toolchain for React Native 0.88 CLI (no Expo, New Architecture): JDK + Android SDK (NDK, CMake) + Node.
FROM eclipse-temurin:17.0.21.1_2-jdk-noble
ENV ANDROID_HOME=/opt/android-sdk
ENV PATH=/opt/node/bin:/opt/android-sdk/cmdline-tools/latest/bin:/opt/android-sdk/build-tools/37.0.0:$PATH
RUN apt-get update && apt-get install -y --no-install-recommends unzip xz-utils git && rm -rf /var/lib/apt/lists/*
RUN curl -fsSLo /tmp/clt.zip https://dl.google.com/android/repository/commandlinetools-linux-16111833_latest.zip \
 && echo "e025545c62a8e64c7559119566a569fb1dec5f60  /tmp/clt.zip" | sha1sum -c - \
 && mkdir -p $ANDROID_HOME/cmdline-tools && unzip -q /tmp/clt.zip -d $ANDROID_HOME/cmdline-tools \
 && mv $ANDROID_HOME/cmdline-tools/cmdline-tools $ANDROID_HOME/cmdline-tools/latest && rm /tmp/clt.zip \
 && yes | sdkmanager --licenses > /dev/null \
 && sdkmanager --install "platform-tools" "platforms;android-37.0" "build-tools;37.0.0" "build-tools;36.0.0" "ndk;27.1.12297006" "cmake;3.22.1" > /dev/null
RUN curl -fsSLo /tmp/node.tar.xz https://nodejs.org/dist/v24.23.0/node-v24.23.0-linux-x64.tar.xz \
 && echo "2fc22187ff0f84142061112bb34fa8e1f5161172f0735b8aa98ba45917fa2369  /tmp/node.tar.xz" | sha256sum -c - \
 && mkdir /opt/node && tar -xJf /tmp/node.tar.xz -C /opt/node --strip-components=1 && rm /tmp/node.tar.xz
ENTRYPOINT ["bash", "/scripts/container-build.sh"]
