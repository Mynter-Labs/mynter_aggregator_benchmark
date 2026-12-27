// SPDX-License-Identifier: MIT
pragma solidity ^0.8.0;

import {Test, console} from "forge-std/Test.sol";

struct PoolKey {
    address currency0;
    address currency1;
    uint24 fee;
    int24 tickSpacing;
    address hooks;
}

struct SwapParams {
    bool zeroForOne;
    int256 amountSpecified;
    uint160 sqrtPriceLimitX96;
}

interface IPool {
    function unlock(bytes calldata data) external returns (bytes memory);
    function swap(PoolKey memory key, SwapParams memory params, bytes calldata hookData) external returns (int256);
    function sync(address currency) external;
    function settle() external payable returns (uint256);
    function take(address currency, address to, uint256 amount) external;
    function extsload(bytes32 slot) external view returns (bytes32);
    function exttload(bytes32 slot) external view returns (bytes32);
}

interface IHook {
    function estimateTarget(bool zeroForOne, int256 amountSpecified) external view returns (uint160);
}

interface IERC20 {
    function transferFrom(address from, address to, uint256 amount) external returns (bool);
    function approve(address spender, uint256 amount) external returns (bool);
}

contract BenchmarkRouter {
    IPool immutable pool;
    address immutable user;

    constructor(address pool_, address user_) {
        pool = IPool(pool_);
        user = user_;
    }

    function execute(PoolKey calldata key, SwapParams calldata params) external payable returns (int256, int256) {
        return abi.decode(pool.unlock(abi.encode(key, params)), (int256, int256));
    }

    function unlockCallback(bytes calldata data) external returns (bytes memory) {
        require(msg.sender == address(pool));
        (PoolKey memory key, SwapParams memory params) = abi.decode(data, (PoolKey, SwapParams));
        pool.swap(key, params, "");
        int256 a0 = int256(uint256(pool.exttload(keccak256(abi.encode(address(this), key.currency0)))));
        int256 a1 = int256(uint256(pool.exttload(keccak256(abi.encode(address(this), key.currency1)))));
        if (a0 > 0) pool.take(key.currency0, user, uint256(a0));
        if (a1 > 0) pool.take(key.currency1, user, uint256(a1));
        if (a0 < 0) {
            if (key.currency0 == address(0)) pool.settle{value: uint256(-a0)}();
            else {
                pool.sync(key.currency0);
                require(IERC20(key.currency0).transferFrom(user, address(pool), uint256(-a0)));
                pool.settle();
            }
        }
        if (a1 < 0) {
            pool.sync(key.currency1);
            require(IERC20(key.currency1).transferFrom(user, address(pool), uint256(-a1)));
            pool.settle();
        }
        if (address(this).balance > 0) {
            (bool ok,) = payable(user).call{value: address(this).balance}("");
            require(ok);
        }
        return abi.encode(a0, a1);
    }

    receive() external payable {}
}

contract AggregatorsMynterTest is Test {
    address constant USDC = 0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48;
    address constant HOOK = 0x52bf1A8075581C2E40854D3ECe7181e1Fb41258B;
    address constant POOL = 0x000000000004444c5dc75cB358380D2e3dE08A90;
    address user;
    BenchmarkRouter router;
    PoolKey key;

    function setUp() public {
        uint256 forkBlock = vm.envUint("BENCHMARK_BLOCK");
        vm.createSelectFork("eth", forkBlock);
        require(block.chainid == 1, "Expected Ethereum mainnet");
        require(HOOK.code.length != 0, "Mynter hook has no code");
        user = makeAddr("aggregatorsBenchmarkUser");
        vm.deal(user, 100_000 ether);
        deal(USDC, user, 1_000_000_000e6);
        router = new BenchmarkRouter(POOL, user);
        vm.deal(address(router), 0);
        vm.prank(user);
        require(IERC20(USDC).approve(address(router), type(uint256).max));
        key = PoolKey(address(0), USDC, 0, 1, HOOK);
        bytes32 id = keccak256(abi.encode(key));
        bytes32 slot = keccak256(abi.encodePacked(id, uint256(6)));
        require(IPool(POOL).extsload(slot) != 0, "Mynter pool is not initialized");
        PoolKey memory standard = PoolKey(address(0), USDC, 500, 10, address(0));
        bytes32 standardSlot = keccak256(abi.encodePacked(keccak256(abi.encode(standard)), uint256(6)));
        uint256 standardPrice = uint160(uint256(IPool(POOL).extsload(standardSlot)));
        require(standardPrice != 0, "Standard ETH/USDC pool is not initialized");
        console.log("BENCH_REFERENCE", vm.toString(standardPrice));
    }

    function testBenchmark() public {
        uint256[6] memory eth = [uint256(0.01 ether), 0.1 ether, 1 ether, 5 ether, 10 ether, 100 ether];
        uint256[6] memory usdc = [uint256(10e6), 100e6, 1_000e6, 10_000e6, 100_000e6, 1_000_000e6];
        for (uint256 mode; mode < 4; ++mode) {
            bool zeroForOne = mode < 2;
            bool exactIn = mode % 2 == 0;
            for (uint256 i; i < 6; ++i) {
                uint256 amount = zeroForOne == exactIn ? eth[i] : usdc[i];
                _run(i, zeroForOne, exactIn, amount);
            }
        }
    }

    function _run(uint256 index, bool zeroForOne, bool exactIn, uint256 amount) private {
        string memory id = string.concat(
            zeroForOne ? "eth-usdc-" : "usdc-eth-", exactIn ? "exact-in-" : "exact-out-", vm.toString(index)
        );
        string memory caseFilter = vm.envOr("BENCHMARK_CASE", string(""));
        if (bytes(caseFilter).length != 0 && keccak256(bytes(caseFilter)) != keccak256(bytes(id))) return;
        int256 specified = exactIn ? -int256(amount) : int256(amount);
        uint256 snapshot = vm.snapshotState();
        uint160 target;
        uint256 gasStart = gasleft();
        uint256 quoteGas;
        try IHook(HOOK).estimateTarget(zeroForOne, specified) returns (uint160 quote) {
            target = quote;
        } catch (bytes memory reason) {
            quoteGas = gasStart - gasleft();
            _line(id, "quote_failed", 0, 0, 0, quoteGas, 0, reason);
            require(vm.revertToStateAndDelete(snapshot));
            return;
        }
        quoteGas = gasStart - gasleft();
        uint256 nativeValue = zeroForOne ? (exactIn ? amount : 1000 ether) : 0;
        vm.prank(user, user);
        gasStart = gasleft();
        try router.execute{gas: 16_700_000, value: nativeValue}(key, SwapParams(zeroForOne, specified, target))
        returns (int256 a0, int256 a1) {
            uint256 gasUsed = gasStart - gasleft();
            int256 specifiedDelta = zeroForOne == exactIn ? a0 : a1;
            int256 otherDelta = zeroForOne == exactIn ? a1 : a0;
            uint256 filled = specifiedDelta < 0 ? uint256(-specifiedDelta) : uint256(specifiedDelta);
            uint256 other = otherDelta < 0 ? uint256(-otherDelta) : uint256(otherDelta);
            bool complete = specifiedDelta == specified && (exactIn ? otherDelta > 0 : otherDelta < 0);
            _line(id, complete ? "ok" : "partial", filled, other, gasUsed, quoteGas, target, "");
        } catch (bytes memory reason) {
            uint256 gasUsed = gasStart - gasleft();
            _line(id, "reverted", 0, 0, gasUsed, quoteGas, target, reason);
        }
        require(vm.revertToStateAndDelete(snapshot));
    }

    function _line(string memory id, string memory status, uint256 filled, uint256 other, uint256 gasUsed, uint256 quoteGas, uint256 target, bytes memory reason) private pure {
        string memory fields = string.concat(id, "|", status, "|", vm.toString(filled), "|", vm.toString(other), "|");
        fields = string.concat(fields, vm.toString(gasUsed), "|", vm.toString(quoteGas), "|", vm.toString(target), "|", vm.toString(reason));
        console.log("BENCH_RESULT", fields);
    }
}
