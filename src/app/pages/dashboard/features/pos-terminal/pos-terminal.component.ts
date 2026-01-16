import { Component, Input, Output, EventEmitter } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Product, CartItem } from '../../core/dashboard.model';

@Component({
  selector: 'app-pos-terminal',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './pos-terminal.component.html',
  styleUrls: ['./pos-terminal.component.css']
})
export class PosTerminalComponent {
  // We alias the inputs so the template can keep using 'posProducts' and 'cartTotal' 
  // if that's what you prefer, OR we clean it up. 
  // To ensure 100% logic match with the parent bindings I gave you:
  
  @Input('posProducts') products: Product[] = []; 
  @Input() cart: CartItem[] = [];
  @Input('cartTotal') total: number = 0; 

  @Output('addToCart') add = new EventEmitter<Product>(); 
  @Output('removeFromCart') remove = new EventEmitter<CartItem>();
  @Output('clearCart') clear = new EventEmitter<void>();
  @Output('checkout') checkout = new EventEmitter<void>();

  trackByProductId(index: number, product: Product): number { return product.id; }
}