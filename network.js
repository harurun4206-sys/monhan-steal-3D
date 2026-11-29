/**
 * network.js
 * マルチプレイ通信・パーティ・クエスト掲示・準備OK・戦闘同期レイヤー
 * PeerJS (WebRTC) を用いてブラウザ間P2P通信（最大4人）を行う
 */
(function () {
  const ROOM_PREFIX = 'MH3D_ROOM_';

  const NET = window.NET = {
    mode: 'solo',         // 'solo' | 'host' | 'guest'
    roomId: null,
    localId: 'p1',
    hunterName: 'Hunter',
    peers: [],            // [{ id, name, equip, isHost, ready }]
    postedQuestId: null,  // ホストが貼ったクエストID
    statusMessage: '',
    peerObj: null,
    hostConn: null,       // ゲスト用：ホストへの接続
    guestConns: new Map(),// ホスト用：peerId -> DataConnection
    onStateReceived: null,
    onPartyChanged: null,
    onQuestDepart: null
  };

  function getLocalEquipSnapshot() {
    if (window.SAVE && window.SAVE.data && window.SAVE.data.equip) {
      return JSON.parse(JSON.stringify(window.SAVE.data.equip));
    }
    return { weaponType: 'longsword', weaponId: 'ls_iron_01', armors: {} };
  }

  function cleanupConnections() {
    if (NET.hostConn) {
      try { NET.hostConn.close(); } catch (e) {}
      NET.hostConn = null;
    }
    for (const conn of NET.guestConns.values()) {
      try { conn.close(); } catch (e) {}
    }
    NET.guestConns.clear();
    if (NET.peerObj) {
      try { NET.peerObj.destroy(); } catch (e) {}
      NET.peerObj = null;
    }
  }

  NET.initLocal = function () {
    cleanupConnections();
    NET.mode = 'solo';
    NET.roomId = null;
    NET.localId = 'p1';
    NET.postedQuestId = null;
    NET.statusMessage = '現在はソロモードです。「部屋を立てる」か「ルームIDを入力して参加」でマルチプレイが可能です。';
    NET.peers = [{
      id: 'p1',
      name: NET.hunterName,
      equip: getLocalEquipSnapshot(),
      isHost: true,
      ready: true
    }];
    notifyParty();
  };

  NET.isHost = function () {
    return NET.mode === 'solo' || NET.mode === 'host';
  };

  // --- HOST: 部屋を立てる ---
  NET.hostRoom = function () {
    cleanupConnections();
    const code = Math.random().toString(36).substring(2, 7).toUpperCase();
    NET.mode = 'host';
    NET.roomId = code;
    NET.localId = 'p1';
    NET.postedQuestId = null;
    NET.statusMessage = `ルーム開設中... ID: 【 ${code} 】`;
    NET.peers = [{
      id: 'p1',
      name: NET.hunterName,
      equip: getLocalEquipSnapshot(),
      isHost: true,
      ready: false
    }];
    notifyParty();

    if (typeof window.Peer === 'undefined') {
      NET.statusMessage = `【 ${code} 】(オフラインモード：PeerJS未読込)`;
      notifyParty();
      return code;
    }

    const peer = new window.Peer(ROOM_PREFIX + code);
    NET.peerObj = peer;

    peer.on('open', () => {
      NET.statusMessage = `ルームID: 【 ${code} 】 を公開中！仲間にこのIDを伝えてください。`;
      notifyParty();
    });

    peer.on('connection', (conn) => {
      conn.on('open', () => {
        if (NET.peers.length >= 4) {
          conn.send({ type: 'ROOM_FULL' });
          setTimeout(() => conn.close(), 200);
          return;
        }
        NET.guestConns.set(conn.peer, conn);
        broadcastLobbyState();
      });

      conn.on('data', (packet) => {
        handleHostReceivedPacket(conn, packet);
      });

      conn.on('close', () => {
        NET.guestConns.delete(conn.peer);
        NET.peers = NET.peers.filter(p => p.connPeerId !== conn.peer);
        broadcastLobbyState();
      });
    });

    peer.on('error', (err) => {
      NET.statusMessage = `通信エラー: ${err.type || err.message}`;
      notifyParty();
    });

    return code;
  };

  // --- GUEST: 部屋に参加する ---
  NET.joinRoom = function (roomId) {
    if (!roomId || !roomId.trim()) return false;
    cleanupConnections();

    const code = roomId.trim().toUpperCase();
    NET.mode = 'guest';
    NET.roomId = code;
    NET.localId = 'p_' + Math.random().toString(36).substring(2, 6);
    NET.postedQuestId = null;
    NET.statusMessage = `ルーム 【 ${code} 】 へ接続中...`;
    NET.peers = [{
      id: NET.localId,
      name: NET.hunterName,
      equip: getLocalEquipSnapshot(),
      isHost: false,
      ready: false
    }];
    notifyParty();

    if (typeof window.Peer === 'undefined') {
      NET.statusMessage = '通信エラー: PeerJSが読み込まれていません。';
      notifyParty();
      return false;
    }

    const peer = new window.Peer();
    NET.peerObj = peer;

    peer.on('open', () => {
      const conn = peer.connect(ROOM_PREFIX + code, { reliable: true });
      NET.hostConn = conn;

      const connectTimeout = setTimeout(() => {
        if (!conn.open) {
          NET.statusMessage = `ルーム 【 ${code} 】 への接続がタイムアウトしました。IDを確認してもう一度「参加」を押してください。`;
          notifyParty();
        }
      }, 6000);

      conn.on('open', () => {
        clearTimeout(connectTimeout);
        NET.statusMessage = `ルームID: 【 ${code} 】 に参加しました！ホストがクエストを貼るのを待っています。`;
        conn.send({
          type: 'JOIN_HELLO',
          player: {
            id: NET.localId,
            name: NET.hunterName,
            equip: getLocalEquipSnapshot(),
            ready: false
          }
        });
        notifyParty();
      });

      conn.on('data', (packet) => {
        handleGuestReceivedPacket(packet);
      });

      conn.on('close', () => {
        clearTimeout(connectTimeout);
        NET.statusMessage = 'ホストとの接続が切断されました。';
        NET.initLocal();
      });
    });

    peer.on('error', () => {
      NET.statusMessage = `ルーム 【 ${code} 】 が見つかりませんでした。IDを確認してください。`;
      notifyParty();
    });

    return true;
  };

  NET.leaveRoom = function () {
    NET.initLocal();
  };

  // --- ロビー操作：ホストがクエストを貼る ---
  NET.postQuest = function (questId) {
    if (!NET.isHost()) return;
    NET.postedQuestId = questId || null;
    // クエスト貼り直し時は全員の準備状態をリセット
    for (const p of NET.peers) {
      p.ready = false;
    }
    broadcastLobbyState();
  };

  // --- ロビー操作：自分の準備OK切り替え ---
  NET.toggleReady = function () {
    const me = NET.peers.find(p => p.id === NET.localId);
    const nextReady = me ? !me.ready : true;

    if (NET.mode === 'host') {
      if (me) {
        me.ready = nextReady;
        me.name = NET.hunterName;
        me.equip = getLocalEquipSnapshot();
      }
      broadcastLobbyState();
    } else if (NET.mode === 'guest' && NET.hostConn && NET.hostConn.open) {
      NET.hostConn.send({
        type: 'UPDATE_MEMBER',
        id: NET.localId,
        name: NET.hunterName,
        equip: getLocalEquipSnapshot(),
        ready: nextReady
      });
    }
  };

  // --- 装備や名前変更をロビーに反映 ---
  NET.syncLocalProfile = function () {
    const me = NET.peers.find(p => p.id === NET.localId);
    if (me) {
      me.name = NET.hunterName;
      me.equip = getLocalEquipSnapshot();
    }
    if (NET.mode === 'host') {
      broadcastLobbyState();
    } else if (NET.mode === 'guest' && NET.hostConn && NET.hostConn.open) {
      NET.hostConn.send({
        type: 'UPDATE_MEMBER',
        id: NET.localId,
        name: NET.hunterName,
        equip: getLocalEquipSnapshot(),
        ready: me ? me.ready : false
      });
    } else {
      notifyParty();
    }
  };

  // --- HOST専用：全員準備OKならクエスト出発を号令 ---
  NET.canDepart = function () {
    if (NET.mode !== 'host') return false;
    if (!NET.postedQuestId) return false;
    if (NET.peers.length === 0) return false;
    return NET.peers.every(p => p.ready === true);
  };

  NET.departQuest = function () {
    if (!NET.canDepart()) return false;
    const packet = {
      type: 'QUEST_DEPART',
      questId: NET.postedQuestId,
      peers: NET.peers
    };
    broadcastToGuests(packet);
    if (typeof NET.onQuestDepart === 'function') {
      NET.onQuestDepart(NET.postedQuestId, NET.peers);
    }
    return true;
  };

  // 送信バッファが詰まっているか判定（WebRTCフリーズ完全防止）
  function isConnCongested(conn) {
    if (!conn || !conn.open) return true;
    if (typeof conn.bufferSize === 'number' && conn.bufferSize > 16384) return true;
    if (conn.dataChannel && conn.dataChannel.bufferedAmount > 16384) return true;
    return false;
  }

  // --- 戦闘中の同期送信 ---
  NET.sendPlayerSync = function (snapshot) {
    if (NET.mode === 'solo') return;
    const pkt = { type: 'PLAYER_SYNC', from: NET.localId, data: snapshot };
    if (NET.mode === 'host') {
      broadcastToGuests(pkt, null, true);
    } else if (!isConnCongested(NET.hostConn)) {
      try { NET.hostConn.send(pkt); } catch (e) {}
    }
  };

  NET.broadcastWorldState = function (worldSnapshot) {
    if (NET.mode !== 'host') return;
    broadcastToGuests({ type: 'WORLD_SYNC', data: worldSnapshot }, null, true);
  };

  // ゲスト側で確定したヒットダメージをホストへ送信（重要イベントなので詰まりチェックなしで即送信）
  NET.sendHitEvent = function (hitData) {
    if (NET.mode !== 'guest') return;
    if (NET.hostConn && NET.hostConn.open) {
      try {
        NET.hostConn.send({
          type: 'PLAYER_HIT',
          from: NET.localId,
          data: hitData
        });
      } catch (e) {}
    }
  };

  // ゲスト側で確定した被弾ダメージをホストへ送信
  NET.sendHurtEvent = function (hurtData) {
    if (NET.mode !== 'guest') return;
    if (NET.hostConn && NET.hostConn.open) {
      try {
        NET.hostConn.send({
          type: 'PLAYER_HURT',
          from: NET.localId,
          data: hurtData
        });
      } catch (e) {}
    }
  };

  // --- 内部受信ハンドラ ---
  function handleHostReceivedPacket(conn, packet) {
    if (!packet) return;
    if (packet.type === 'JOIN_HELLO' && packet.player) {
      const existing = NET.peers.find(p => p.id === packet.player.id);
      if (!existing && NET.peers.length < 4) {
        NET.peers.push({
          id: packet.player.id,
          connPeerId: conn.peer,
          name: packet.player.name || 'Hunter',
          equip: packet.player.equip || getLocalEquipSnapshot(),
          isHost: false,
          ready: false
        });
      }
      broadcastLobbyState();
    } else if (packet.type === 'UPDATE_MEMBER') {
      const target = NET.peers.find(p => p.id === packet.id);
      if (target) {
        if (packet.name) target.name = packet.name;
        if (packet.equip) target.equip = packet.equip;
        if (typeof packet.ready === 'boolean') target.ready = packet.ready;
        broadcastLobbyState();
      }
    } else if (packet.type === 'PLAYER_SYNC') {
      // 他のゲストにも中継しつつホスト自身も適用
      broadcastToGuests(packet, conn.peer);
      if (NET.onStateReceived) NET.onStateReceived(packet);
    } else if (packet.type === 'PLAYER_HIT' || packet.type === 'PLAYER_HURT') {
      if (NET.onStateReceived) NET.onStateReceived(packet);
    }
  }

  function handleGuestReceivedPacket(packet) {
    if (!packet) return;
    if (packet.type === 'ROOM_FULL') {
      NET.statusMessage = 'ルームが満員（4人）のため参加できませんでした。';
      NET.initLocal();
    } else if (packet.type === 'LOBBY_SYNC') {
      NET.peers = packet.peers || [];
      NET.postedQuestId = packet.postedQuestId || null;
      notifyParty();
    } else if (packet.type === 'QUEST_DEPART') {
      if (packet.peers) NET.peers = packet.peers;
      if (typeof NET.onQuestDepart === 'function') {
        NET.onQuestDepart(packet.questId, NET.peers);
      }
    } else if (NET.onStateReceived) {
      NET.onStateReceived(packet);
    }
  }

  function broadcastToGuests(packet, excludeConnPeerId = null, dropIfCongested = false) {
    for (const [peerId, conn] of NET.guestConns.entries()) {
      if (excludeConnPeerId && peerId === excludeConnPeerId) continue;
      if (!conn || !conn.open) continue;
      if (dropIfCongested && isConnCongested(conn)) continue;
      try {
        conn.send(packet);
      } catch (e) {}
    }
  }

  function broadcastLobbyState() {
    broadcastToGuests({
      type: 'LOBBY_SYNC',
      peers: NET.peers,
      postedQuestId: NET.postedQuestId
    });
    notifyParty();
  }

  function notifyParty() {
    if (typeof NET.onPartyChanged === 'function') {
      NET.onPartyChanged(NET.peers, NET.mode, NET.roomId);
    }
  }

  // --- 同一PC・同一ブラウザのウィンドウ同士なら file:// でも 0.01秒で確実に直通させる ---
  (function setupLocalStorageBus() {
    const BUS_KEY = 'MH3D_LOCAL_BUS_MSG';
    const localGuestConns = new Map();

    function postBus(payload) {
      try {
        payload._nonce = Date.now() + '_' + Math.random();
        localStorage.setItem(BUS_KEY, JSON.stringify(payload));
      } catch (e) {}
    }

    window.addEventListener('storage', (ev) => {
      if (ev.key !== BUS_KEY || !ev.newValue) return;
      let msg;
      try { msg = JSON.parse(ev.newValue); } catch (e) { return; }
      if (!msg || !msg.roomId) return;

      // HOST側：ローカルGUESTからの接続・パケットを受信
      if (NET.mode === 'host' && msg.roomId === NET.roomId && msg.to === 'HOST') {
        let fakeConn = localGuestConns.get(msg.fromPeer);
        if (!fakeConn) {
          fakeConn = {
            peer: msg.fromPeer,
            open: true,
            bufferSize: 0,
            send(pkt) {
              postBus({ roomId: NET.roomId, to: msg.fromPeer, packet: pkt });
            },
            close() {
              this.open = false;
            }
          };
          localGuestConns.set(msg.fromPeer, fakeConn);
          NET.guestConns.set(msg.fromPeer, fakeConn);
        }
        handleHostReceivedPacket(fakeConn, msg.packet);
      }

      // GUEST側：ローカルHOSTからのパケットを受信
      if (NET.mode === 'guest' && msg.roomId === NET.roomId && msg.to === 'local_' + NET.localId) {
        if (NET.hostConn && !NET.hostConn._localReady) {
          NET.hostConn._localReady = true;
          NET.statusMessage = `ルームID: 【 ${NET.roomId} 】 に参加しました！ホストがクエストを貼るのを待っています。`;
          notifyParty();
        }
        handleGuestReceivedPacket(msg.packet);
      }
    });

    const origJoinRoom = NET.joinRoom;
    NET.joinRoom = function (roomId) {
      const ok = origJoinRoom(roomId);
      if (!ok) return false;
      const code = roomId.trim().toUpperCase();
      const myPeerTag = 'local_' + NET.localId;

      const localConn = {
        open: true,
        _localReady: false,
        bufferSize: 0,
        send(pkt) {
          postBus({ roomId: code, to: 'HOST', fromPeer: myPeerTag, packet: pkt });
        },
        close() {
          this.open = false;
        }
      };

      // ローカル直通接続を最優先で固定（後からPeerJSが上書きするのを防ぐ）
      NET.hostConn = localConn;
      const origSend = NET.sendPlayerSync;
      const origHit = NET.sendHitEvent;
      const origHurt = NET.sendHurtEvent;
      const origToggle = NET.toggleReady;
      const origSyncProf = NET.syncLocalProfile;

      // 常に localConn が生きている間はそちらを使うように維持
      const keepLocalTimer = setInterval(() => {
        if (NET.mode !== 'guest' || NET.roomId !== code) {
          clearInterval(keepLocalTimer);
          return;
        }
        if (NET.hostConn !== localConn) {
          NET.hostConn = localConn;
        }
      }, 50);

      setTimeout(() => {
        if (NET.mode === 'guest' && NET.roomId === code) {
          NET.hostConn = localConn;
          localConn.send({
            type: 'JOIN_HELLO',
            player: {
              id: NET.localId,
              name: NET.hunterName,
              equip: getLocalEquipSnapshot(),
              ready: false
            }
          });
        }
      }, 80);

      return true;
    };
  })();

  NET.initLocal();
})();